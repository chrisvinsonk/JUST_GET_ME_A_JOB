"""
just get me a job — pure validation for appearance settings (config/ui-appearance.json).

Mirrors Career-Ops appearance-schema.mjs: the browser and the API route share it.
Untrusted JSON in, safe values out. Never throws.
"""

import re
from typing import Any


ROLE_IDS = ["ui", "heading", "preview", "previewHeading", "code"]
WIDTHS = ["small", "medium", "full"]
DEFAULT_APPEARANCE = {"fonts": {}, "uiSize": 100, "previewSize": 100, "width": "small", "logos": True}

# System font names go into a quoted CSS string, so only plain name chars allowed.
# Python's re doesn't support \p{L}; use a permissive ASCII+unicode class instead.
FAMILY_RE = re.compile(r"^[\w .,&'()+\u00C0-\u024F_-]{1,80}$")
DATA_URL_RE = re.compile(r"^data:[\w/.+-]{0,60};base64,[A-Za-z0-9+/=]+$")

# One uploaded font as a data URL (~3 MB), and the whole saved file.
MAX_FONT_DATA = 4 * 1024 * 1024
MAX_APPEARANCE_BYTES = 24 * 1024 * 1024


def _num(v: Any, min_v: int, max_v: int, dflt: int) -> int:
    if isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) != float("inf"):
        return min(max_v, max(min_v, round(v)))
    return dflt


def normalize_appearance(raw: Any) -> dict:
    """
    Coerce untrusted JSON into a safe Appearance. Never throws.

    Args:
        raw: Parsed JSON value (dict or anything else).

    Returns:
        A normalized appearance dict with keys: fonts, uiSize, previewSize, width.
    """
    out = {"fonts": {}, "uiSize": 100, "previewSize": 100, "width": "small", "logos": True}
    if not raw or not isinstance(raw, dict):
        return out

    out["uiSize"] = _num(raw.get("uiSize"), 80, 140, 100)
    out["previewSize"] = _num(raw.get("previewSize"), 80, 160, 100)
    out["width"] = raw.get("width") if raw.get("width") in WIDTHS else "small"
    out["logos"] = raw.get("logos") if isinstance(raw.get("logos"), bool) else True

    fonts = raw.get("fonts")
    if isinstance(fonts, dict):
        for role_id in ROLE_IDS:
            f = fonts.get(role_id)
            if not f or not isinstance(f, dict):
                continue
            if (
                f.get("kind") == "system"
                and isinstance(f.get("family"), str)
                and FAMILY_RE.match(f["family"])
            ):
                out["fonts"][role_id] = {"kind": "system", "family": f["family"]}
            elif (
                f.get("kind") == "upload"
                and isinstance(f.get("data"), str)
                and len(f["data"]) <= MAX_FONT_DATA
                and DATA_URL_RE.match(f["data"])
            ):
                out["fonts"][role_id] = {
                    "kind": "upload",
                    "family": f"UserFont-{role_id}",
                    "data": f["data"],
                }
    return out
