"""
just get me a job — comment-preserving YAML edits for config/profile.yml.

Mirrors Career-Ops profile-yaml-edit.mjs: js-yaml never emits comments, so a
parse → merge → dump round trip drops every comment. We edit the known keys
as text instead, leaving every other line byte-for-byte.

The edited text must parse to exactly `expected` (the document the route's own
merge produced). When it does not, or the file uses a shape the line edit does
not place, callers fall back to yaml.dump(expected).
"""

import re
import json
from typing import Any
import yaml


def _scalar(value) -> str:
    if isinstance(value, str):
        return json.dumps(value)
    return str(value)


def _indent_of(line: str) -> str:
    m = re.match(r"^[ ]*", line)
    return m.group(0) if m else ""


def _is_blank_or_comment(line: str) -> bool:
    trimmed = line.strip()
    return trimmed == "" or trimmed.startswith("#")


def _trailing_comment(value: str) -> str:
    """The trailing `# comment` of a `key: value` line, with its leading space."""
    flow = bool(re.match(r"^\s*[[{]", value))
    quote = ""
    closed_at = -1
    scalar_start = True
    for i, c in enumerate(value):
        prev = " " if i == 0 else value[i - 1]
        if quote:
            if quote == '"' and c == "\\":
                continue
            elif quote == "'" and c == "'" and i + 1 < len(value) and value[i + 1] == "'":
                continue
            elif c == quote:
                quote = ""
                closed_at = i
        elif c.isspace():
            continue
        elif c in ('"', "'") and scalar_start:
            quote = c
            scalar_start = False
        elif c != "#" or not prev.isspace():
            next_ch = value[i + 1] if i + 1 < len(value) else ""
            mapping_colon = (
                c == ":"
                and (closed_at == i - 1 or bool(re.match(r"^$|[\s,[\]{}]", next_ch)))
            )
            scalar_start = flow and (c in "[{," or mapping_colon)
        else:
            start = i
            while start > 0 and value[start - 1].isspace():
                start -= 1
            return value[start:]
    return ""


def _find_section(lines: list[str], section: str) -> dict | int | None:
    """The lines of one top-level block mapping: [header, end). -1 when absent; null when header is not plain."""
    headers = [i for i, line in enumerate(lines) if line.startswith(f"{section}:")]
    if len(headers) == 0:
        return -1
    if len(headers) > 1 or not re.match(r"^\s*(#.*)?$", lines[headers[0]][len(section) + 1:]):
        return None
    start = headers[0]
    end = start + 1
    while end < len(lines) and (_is_blank_or_comment(lines[end]) or lines[end].startswith(" ")):
        end += 1
    while end > start + 1 and (lines[end - 1].strip() == "" or lines[end - 1].startswith("#")):
        end -= 1
    return {"start": start, "end": end}


def _list_items(lines: list[str], at: int, end: int, indent: str) -> dict:
    """The block-list items under the key at `at`."""
    last = at
    dash = -1
    for i in range(at + 1, end):
        if _is_blank_or_comment(lines[i]):
            continue
        width = len(_indent_of(lines[i]))
        if re.match(r"^\s*- ", lines[i]) and width >= len(indent):
            last = i
            if dash == -1:
                dash = width
        elif dash != -1 and width > dash:
            last = i
        else:
            break
    first_item = next(
        (ln for ln in lines[at + 1:last + 1] if re.match(r"^\s*- ", ln)),
        None,
    )
    item_indent = _indent_of(first_item) if first_item else f"{indent}  "
    kept = []
    for line in lines[at + 1:last + 1]:
        if line.strip().startswith("#"):
            kept.append(line)
            continue
        value = re.sub(r"^\s*(?:-\s+)?", "", line)
        # Strip the leading `key:` or `- ` prefix from a list item to extract its trailing comment
        value = re.sub(r"^[^\s'" + r'"#:]' + r"]+:", "", value)
        comment = _trailing_comment(value).strip()
        if comment:
            kept.append(f"{item_indent}{comment}")
    return {"last": last, "kept": kept, "item_indent": item_indent}


def _set_section(lines: list[str], section: str, values: dict) -> bool:
    """Set `section.key` values in profile.yml text, keeping every other line."""
    found = _find_section(lines, section)
    if found is None:
        return False
    if found == -1:
        if lines and lines[-1] == "":
            lines.pop()
        if lines and lines[-1].strip() != "":
            lines.append("")
        lines.append(f"{section}:")
        lines.append("")
        return _set_section(lines, section, values)

    start = found["start"]
    end = found["end"]
    first_child = next(
        (ln for ln in lines[start + 1:end] if not _is_blank_or_comment(ln)),
        None,
    )
    indent = _indent_of(first_child) if first_child else "  "

    for key, value in values.items():
        at = -1
        for i in range(start + 1, end):
            if lines[i].startswith(f"{indent}{key}:"):
                at = i
                break

        if isinstance(value, list):
            items = [json.dumps(item) for item in value]
            if at == -1:
                block = (
                    [f"{indent}{key}:", *[f"{indent}  - {item}" for item in items]]
                    if items
                    else [f"{indent}{key}: []"]
                )
            else:
                rest = lines[at][len(indent) + len(key) + 1:]
                comment = _trailing_comment(rest)
                prefix = rest[: len(rest) - len(comment)].strip()
                if prefix == "":
                    li = _list_items(lines, at, end, indent)
                    if items:
                        next_lines = (
                            [f"{indent}{key}:{comment}", *li["kept"], *[f"{li['item_indent']}- {item}" for item in items]]
                        )
                    else:
                        next_lines = [f"{indent}{key}: []{comment}", *li["kept"]]
                    lines[at : li["last"] - at + 1] = next_lines
                    end += len(next_lines) - (li["last"] - at + 1)
                    continue
                lines[at] = f"{indent}{key}: [{', '.join(items)}]{comment}"
                continue
        elif at != -1:
            rest = lines[at][len(indent) + len(key) + 1:]
            comment = _trailing_comment(rest)
            lines[at] = f"{indent}{key}: {_scalar(value)}{comment}"
            continue
        else:
            block = [f"{indent}{key}: {_scalar(value)}"]

        # A new key goes after the section's last indented line.
        insert = start + 1
        for i in range(start + 1, end):
            if re.match(r"^\s+\S", lines[i]):
                insert = i + 1
        lines[insert:insert] = block
        end += len(block)

    return True


def patch_profile_text(source: str, patch: dict, expected: Any) -> str | None:
    """
    Set `section.key` values in profile.yml text, keeping every other line.

    Args:
        source: The profile text the route parsed.
        patch: section -> key -> value mapping.
        expected: The document the route's own merge produced.

    Returns:
        The edited text if it parses to exactly `expected`, else None
        (caller falls back to yaml.dump(expected)).
    """
    eol = "\r\n" if "\r\n" in source else "\n"
    lines = source.split("\r\n" if "\r\n" in source else "\n")
    for section, values in patch.items():
        if not _set_section(lines, section, values):
            return None
    if lines[-1] != "":
        lines.append("")
    text = eol.join(lines)
    try:
        if yaml.safe_load(text) == expected:
            return text
    except Exception:
        pass
    return None


def patch_top_level_key(source: str, key: str, value: str | None, expected: Any) -> str | None:
    """
    Set or remove one top-level `key: "value"` line in profile.yml text.

    Same contract as patch_profile_text.
    """
    eol = "\r\n" if "\r\n" in source else "\n"
    lines = source.split("\r\n" if "\r\n" in source else "\n")
    at = next((i for i, ln in enumerate(lines) if ln.startswith(f"{key}:")), -1)

    if at == -1:
        if value is not None:
            if lines and lines[-1] == "":
                lines.pop()
            if lines and lines[-1].strip() != "":
                lines.append("")
            lines.append(f"{key}: {json.dumps(value)}")
    elif value is None:
        lines.pop(at)
    else:
        rest = lines[at][len(key) + 1:]
        comment = _trailing_comment(rest)
        lines[at] = f"{key}: {json.dumps(value)}{comment}"

    if lines[-1] != "":
        lines.append("")
    text = eol.join(lines)
    try:
        if yaml.safe_load(text) == expected:
            return text
    except Exception:
        pass
    return None


# What config/profile.example.yml says about the person it describes, by section.
EXAMPLE_PERSON = {
    "candidate": ["full_name", "email", "phone", "location", "linkedin", "portfolio_url", "github", "twitter"],
    "target_roles": ["primary", "archetypes"],
    "narrative": ["headline", "exit_story", "superpowers", "proof_points"],
    "compensation": ["target_range", "minimum", "location_flexibility"],
    "location": ["country", "city", "timezone", "visa_status", "authorized_in"],
}


def first_profile_text(template: str) -> str:
    """
    The template as a first profile: its comments and settings, without the person
    it describes. config/profile.yml is ground truth for facts once it exists.
    """
    seed = yaml.safe_load(template)
    if not seed or not isinstance(seed, dict):
        return template
    expected = dict(seed)
    patch = {}
    for section, keys in EXAMPLE_PERSON.items():
        values = expected.get(section)
        if not values or not isinstance(values, dict):
            continue
        present = [k for k in keys if k in values]
        if not present:
            continue
        patch[section] = {k: ([] if isinstance(values[k], list) else "") for k in present}
        expected[section] = {**values, **patch[section]}
    return patch_profile_text(template, patch, expected) or yaml.dump(expected, default_flow_style=False, sort_keys=False)
