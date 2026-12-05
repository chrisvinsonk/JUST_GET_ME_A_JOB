"""
just get me a job — Config API.

Replicates Career-Ops config module end-to-end:
  GET/PUT  /api/config/appearance   — UI appearance (fonts, sizes, width)
  GET      /api/config/profile      — Read candidate profile (config/profile.yml)
  POST     /api/config/profile      — Patch candidate profile (comment-preserving)
  GET/POST /api/config/page-format  — Page format for PDF rendering (a4/letter/auto)

All writes are atomic with backup. Profile edits preserve comments in the YAML file.
"""

import json
import os
import shutil
import yaml
from pathlib import Path
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from typing import Any

from app.core.config import settings, _PROJECT_ROOT
from app.core.data_root import resolve_data_root
from app.core.code_root import resolve_code_root
from app.core.profile_path import get_profile_path, DEFAULT_PROFILE_REF
from app.core.safe_write import atomic_write, atomic_write_with_backup
from app.core.profile_yaml_edit import patch_profile_text, patch_top_level_key, first_profile_text
from app.core.appearance_schema import normalize_appearance, DEFAULT_APPEARANCE, MAX_APPEARANCE_BYTES
from app.core.page_format import PAGE_FORMATS, DEFAULT_PAGE_FORMAT, normalize_page_format

router = APIRouter(tags=["config"])


# ── Helpers ──────────────────────────────────────────────────────────

def _data_root() -> str:
    """Resolve the data root, falling back to project root if env not set."""
    root = settings.DATA_ROOT.strip() if settings.DATA_ROOT else ""
    if not root:
        # Fall back to project root (config/ will be appended by _config_dir)
        return _PROJECT_ROOT
    return root


def _config_dir() -> str:
    return os.path.join(_data_root(), settings.CONFIG_DIR)


def _profile_path() -> str:
    """Resolve the profile file path (CAREER_OPS_PROFILE env wins)."""
    if settings.CAREER_OPS_PROFILE.strip():
        return os.path.join(_data_root(), settings.CAREER_OPS_PROFILE)
    return os.path.join(_config_dir(), "profile.yml")


def _appearance_path() -> str:
    return os.path.join(_config_dir(), "ui-appearance.json")


def _code_root() -> str:
    if settings.CODE_ROOT.strip():
        return settings.CODE_ROOT
    # Default: parent of backend/
    return os.path.join(_PROJECT_ROOT, "..")


def _read_json_file(path: str) -> Any | None:
    try:
        with open(path, "r", encoding="utf-8") as f:
            return yaml.safe_load(f) if path.endswith((".yml", ".yaml")) else json.load(f)
    except FileNotFoundError:
        return None
    except Exception:
        return None


# ── Appearance ───────────────────────────────────────────────────────

@router.get("/appearance")
async def get_appearance():
    """
    GET /api/config/appearance

    Returns the current UI appearance settings from config/ui-appearance.json.
    Returns null if the file is missing (never saved, or deleted to reset).
    Returns 500 if the file is damaged (unreadable/broken JSON).
    """
    path = _appearance_path()
    try:
        with open(path, "r", encoding="utf-8") as f:
            raw = json.load(f)
    except FileNotFoundError:
        return JSONResponse(content=None)
    except Exception:
        raise HTTPException(status_code=500, detail="config/ui-appearance.json could not be read. Fix or delete it, then reload.")

    if raw is None or not isinstance(raw, dict):
        raise HTTPException(status_code=500, detail="config/ui-appearance.json could not be read. Fix or delete it, then reload.")

    return normalize_appearance(raw)


@router.put("/appearance")
async def put_appearance(request: Request):
    """
    PUT /api/config/appearance

    Validates and writes UI appearance settings to config/ui-appearance.json.
    Writes atomically with backup.
    """
    # Size check
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit():
        if int(content_length) > MAX_APPEARANCE_BYTES:
            raise HTTPException(status_code=413, detail="Appearance settings are too large.")

    body = await request.json()
    if not isinstance(body, dict):
        raise HTTPException(status_code=400, detail="Expected a JSON object (and not an oversized one).")

    path = _appearance_path()

    # Re-check the file: if damaged, reject with 409
    try:
        with open(path, "r", encoding="utf-8") as f:
            existing = json.load(f)
        if existing is None or not isinstance(existing, dict):
            raise HTTPException(status_code=409, detail="config/ui-appearance.json could not be read. Fix or delete it, then reload.")
    except FileNotFoundError:
        pass  # Missing is fine — we'll create it
    except Exception:
        raise HTTPException(status_code=409, detail="config/ui-appearance.json could not be read. Fix or delete it, then reload.")

    normalized = normalize_appearance(body)
    try:
        atomic_write(path, json.dumps(normalized, indent=2))
    except Exception:
        raise HTTPException(status_code=500, detail="Could not write config/ui-appearance.json.")

    return {"ok": True}


# ── Profile ──────────────────────────────────────────────────────────

@router.get("/profile")
async def get_profile():
    """
    GET /api/config/profile

    Reads the candidate profile from config/profile.yml.
    Returns the parsed YAML, or null if the file doesn't exist.
    """
    path = _profile_path()
    data = _read_json_file(path)
    if data is None:
        return JSONResponse(content=None)
    return data


@router.post("/profile")
async def patch_profile(request: Request):
    """
    POST /api/config/profile

    Patches the candidate profile in config/profile.yml using comment-preserving
    line edits. Accepts any partial YAML document with the same structure as
    config/profile.yml. All sections are supported: candidate, target_roles,
    narrative, compensation, location, language, follow_ups, followup_cadence,
    page_format, spend_tier, cv, cover_letter, culture_screen, latex, contact_preferences,
    outreach, application_email, ai_disclosure, proposals, apply, scan, pipeline,
    re_apply_windows.

    On first create (no profile.yml), seeds from config/profile.example.yml
    without the person's details.
    """
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="bad json")

    # Validate
    if not payload or not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="profile update must be an object")

    if not any(isinstance(v, (dict, list, str, int, float, bool)) for v in payload.values()):
        raise HTTPException(status_code=400, detail="nothing to write")

    path = _profile_path()
    root = _data_root()
    code_root = _code_root()

    # DATA-LOSS GUARD: distinguish "no profile yet" from "profile exists but is malformed"
    if not os.path.exists(path):
        # Seed from example
        example_path = os.path.join(_PROJECT_ROOT, "backend", "app", "config_files", "profile.example.yml")
        try:
            with open(example_path, "r", encoding="utf-8") as f:
                source = first_profile_text(f.read())
            base = yaml.safe_load(source) or {}
            seeded = len(base) > 0
        except Exception:
            source = ""
            base = {}
            seeded = False
    else:
        try:
            with open(path, "r", encoding="utf-8") as f:
                source = f.read()
            parsed = yaml.safe_load(source)
        except Exception:
            raise HTTPException(status_code=409, detail="config/profile.yml exists but is not valid YAML — refusing to overwrite it.")

        if not isinstance(parsed, dict):
            raise HTTPException(
                status_code=409,
                detail="config/profile.yml must contain named settings, not a list or single value. Refusing to overwrite it.",
            )
        base = parsed
        seeded = False

    # Deep-merge payload into base (shallow top-level merge, deeper merge for known dict sections)
    merged: dict[str, Any] = dict(base) if isinstance(base, dict) else {}

    # Known dict sections that need deep merge (not replacement)
    deep_merge_sections = {
        "candidate", "target_roles", "narrative", "compensation", "location",
        "language", "follow_ups", "followup_cadence", "cv", "cover_letter",
        "culture_screen", "latex", "contact_preferences", "outreach",
        "application_email", "ai_disclosure", "proposals", "apply", "scan",
        "pipeline", "evidence_freshness", "github_evidence",
    }

    for key, value in payload.items():
        if key in deep_merge_sections and isinstance(value, dict) and isinstance(merged.get(key), dict):
            merged[key] = {**merged[key], **value}
        else:
            merged[key] = value

    # Build patch for comment-preserving edit (only dict sections get patched; top-level scalars use patch_top_level_key)
    patch: dict[str, Any] = {}
    for key, value in payload.items():
        if key in deep_merge_sections and isinstance(value, dict):
            patch[key] = value

    try:
        text = patch_profile_text(source, patch, merged) if source else None
        if text is None:
            text = yaml.dump(merged, default_flow_style=False, sort_keys=False)
        atomic_write_with_backup(path, text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return {"ok": True, "seeded": seeded}


# ── Page Format ──────────────────────────────────────────────────────

@router.get("/page-format")
async def get_page_format():
    """
    GET /api/config/page-format

    Returns available page formats, the default, and the user's override
    from config/profile.yml (page_format key).
    """
    path = _profile_path()
    override = None

    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                parsed = yaml.safe_load(f)
            if isinstance(parsed, dict) and "page_format" in parsed:
                override = parsed["page_format"]
        except Exception:
            # Unreadable profile: report nothing stated rather than guessing
            pass

    return {
        "formats": sorted(PAGE_FORMATS),
        "default": DEFAULT_PAGE_FORMAT,
        "override": override,
    }


@router.post("/page-format")
async def post_page_format(request: Request):
    """
    POST /api/config/page-format

    Sets or removes the page_format key in config/profile.yml.
    Body: { "page_format": "a4" | "letter" | null }
    """
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="bad json")

    if not body or "page_format" not in body:
        raise HTTPException(status_code=400, detail="page_format is required")

    raw = body["page_format"]
    chosen: str | None = None
    if raw is not None:
        chosen = normalize_page_format(raw)
        if not chosen:
            raise HTTPException(
                status_code=400,
                detail=f"page_format must be one of: {', '.join(sorted(PAGE_FORMATS))}",
            )

    path = _profile_path()
    root = _data_root()
    code_root = _code_root()

    # No preference and no profile: nothing to remove
    if not chosen and not os.path.exists(path):
        return {"ok": True, "override": None}

    # Read or seed base
    if not os.path.exists(path):
        example_path = os.path.join(_PROJECT_ROOT, "backend", "app", "config_files", "profile.example.yml")
        try:
            with open(example_path, "r", encoding="utf-8") as f:
                source = first_profile_text(f.read())
            seeded = yaml.safe_load(source)
        except Exception:
            raise HTTPException(status_code=500, detail="config/profile.example.yml could not be read as a profile, so no profile was created.")
        if not isinstance(seeded, dict):
            raise HTTPException(status_code=500, detail="config/profile.example.yml could not be read as a profile, so no profile was created.")
        base = seeded
        source_text = source
    else:
        try:
            with open(path, "r", encoding="utf-8") as f:
                source_text = f.read()
            parsed = yaml.safe_load(source_text)
        except Exception:
            raise HTTPException(status_code=409, detail="config/profile.yml exists but is not valid YAML. Refusing to overwrite it.")
        if not isinstance(parsed, dict):
            raise HTTPException(
                status_code=409,
                detail="config/profile.yml must contain named settings, not a list or single value. Refusing to overwrite it.",
            )
        base = parsed

    # No preference and none stated: nothing to write
    if not chosen and "page_format" not in base:
        return {"ok": True, "override": None}

    merged = dict(base)
    if chosen:
        merged["page_format"] = chosen
    else:
        merged.pop("page_format", None)

    try:
        text = patch_top_level_key(source_text, "page_format", chosen, merged) if source_text else None
        if text is None:
            text = yaml.dump(merged, default_flow_style=False, sort_keys=False)
        atomic_write_with_backup(path, text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return {"ok": True, "override": chosen}


# ── Follow-ups cadence ───────────────────────────────────────────────

FOLLOWUP_CADENCE_KEYS = {
    "applied_first_days": int,
    "applied_subsequent_days": int,
    "applied_max_followups": int,
    "reply_window_days": int,
    "responded_initial_days": int,
    "responded_subsequent_days": int,
    "interview_thankyou_days": int,
    "interview_followups": bool,
}


def _read_followups(path: str) -> dict:
    """Read follow_ups and followup_cadence from config/profile.yml."""
    result: dict = {"follow_ups": {"enabled": True}, "followup_cadence": {}}
    if not os.path.exists(path):
        return result
    try:
        with open(path, "r", encoding="utf-8") as f:
            parsed = yaml.safe_load(f)
    except Exception:
        return result
    if not isinstance(parsed, dict):
        return result
    fu = parsed.get("follow_ups")
    if isinstance(fu, dict):
        result["follow_ups"] = {"enabled": bool(fu.get("enabled", True))}
    fc = parsed.get("followup_cadence")
    if isinstance(fc, dict):
        for key, caster in FOLLOWUP_CADENCE_KEYS.items():
            if key in fc:
                try:
                    result["followup_cadence"][key] = caster(fc[key])
                except (TypeError, ValueError):
                    pass
    return result


@router.get("/followups")
async def get_followups():
    """
    GET /api/config/followups

    Returns follow-up cadence settings from config/profile.yml:
    follow_ups.enabled plus the followup_cadence fields.
    """
    path = _profile_path()
    return _read_followups(path)


@router.post("/followups")
async def post_followups(request: Request):
    """
    POST /api/config/followups

    Persists follow-up cadence settings to config/profile.yml.
    Body: { "follow_ups": {"enabled": bool}, "followup_cadence": {...} }
    """
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="bad json")

    if not body or not isinstance(body, dict):
        raise HTTPException(status_code=400, detail="follow-ups update must be an object")

    path = _profile_path()
    root = _data_root()
    code_root = _code_root()

    if not os.path.exists(path):
        example_path = os.path.join(_PROJECT_ROOT, "backend", "app", "config_files", "profile.example.yml")
        try:
            with open(example_path, "r", encoding="utf-8") as f:
                source = first_profile_text(f.read())
            base = yaml.safe_load(source) or {}
            seeded = len(base) > 0
        except Exception:
            source = ""
            base = {}
            seeded = False
    else:
        try:
            with open(path, "r", encoding="utf-8") as f:
                source = f.read()
            parsed = yaml.safe_load(source)
        except Exception:
            raise HTTPException(status_code=409, detail="config/profile.yml exists but is not valid YAML — refusing to overwrite it.")
        if not isinstance(parsed, dict):
            raise HTTPException(
                status_code=409,
                detail="config/profile.yml must contain named settings, not a list or single value. Refusing to overwrite it.",
            )
        base = parsed
        seeded = False

    merged = dict(base) if isinstance(base, dict) else {}

    patch = {}
    if "follow_ups" in body and isinstance(body["follow_ups"], dict):
        fu = body["follow_ups"]
        if "enabled" in fu and isinstance(fu["enabled"], bool):
            patch.setdefault("follow_ups", {})["enabled"] = fu["enabled"]
    if "followup_cadence" in body and isinstance(body["followup_cadence"], dict):
        fc = {}
        for key, caster in FOLLOWUP_CADENCE_KEYS.items():
            if key in body["followup_cadence"]:
                try:
                    fc[key] = caster(body["followup_cadence"][key])
                except (TypeError, ValueError):
                    pass
        if fc:
            patch["followup_cadence"] = fc

    if not patch:
        raise HTTPException(status_code=400, detail="nothing to write")

    for section, vals in patch.items():
        merged[section] = vals

    try:
        text = patch_profile_text(source, patch, merged) if source else None
        if text is None:
            text = yaml.dump(merged, default_flow_style=False, sort_keys=False)
        atomic_write_with_backup(path, text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return {"ok": True, "seeded": seeded}


# ── CLIs ─────────────────────────────────────────────────────────────

KNOWN_CLIS = [
    {"id": "claude", "name": "Claude Code", "bin": "claude", "run": "claude -p", "url": "https://claude.ai/code"},
    {"id": "codex", "name": "Codex", "bin": "codex", "run": "codex exec", "url": "https://github.com/openai/codex"},
    {"id": "gemini", "name": "Gemini CLI", "bin": "gemini", "run": "gemini -p", "url": "https://github.com/google-gemini/gemini-cli"},
    {"id": "opencode", "name": "OpenCode", "bin": "opencode", "run": "opencode run", "url": "https://opencode.ai"},
    {"id": "pi", "name": "Pi", "bin": "pi", "run": "pi -p", "url": "https://pi.ai"},
    {"id": "copilot", "name": "GitHub Copilot CLI", "bin": "copilot", "run": "copilot -p", "url": "https://docs.github.com/en/copilot/github-copilot-in-the-cli"},
    {"id": "qwen", "name": "Qwen CLI", "bin": "qwen", "run": "qwen -p", "url": "https://qwen.ai/qwencode"},
    {"id": "antigravity", "name": "Antigravity CLI", "bin": "agy", "run": "agy -p", "url": "https://antigravity.ai"},
    {"id": "grok", "name": "Grok Build CLI", "bin": "grok", "run": "grok -p", "url": "https://docs.x.ai/build/overview"},
    {"id": "hermes", "name": "Hermes Agent", "bin": "hermes", "run": "hermes chat", "url": "https://hermes.ai"},
    {"id": "oh-my-pi", "name": "Oh My Pi", "bin": "omp", "run": "omp -p", "url": "https://ohmypi.ai"},
]


@router.get("/clis")
async def get_clis():
    """
    GET /api/config/clis

    Detects which agnostic CLIs are installed on THIS machine (local-first).
    """

    def find_bin(bin_name: str) -> str | None:
        return shutil.which(bin_name)

    clis = []
    for spec in KNOWN_CLIS:
        found = find_bin(spec["bin"])
        clis.append({
            "id": spec["id"],
            "name": spec["name"],
            "run": spec["run"],
            "url": spec["url"],
            "installed": bool(found),
            "path": found,
        })

    return {"clis": clis, "remembered": None}
