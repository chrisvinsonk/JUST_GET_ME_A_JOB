"""
CV Studio API — Replicating Career-Ops cv.md editor, preview, and generation backend:
- Reading and writing cv.md with optimistic conflict detection
- Building/previewing tailored CV markup and compiling PDF/HTML artifacts
"""

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse, FileResponse
from pydantic import BaseModel
from typing import Dict, Any, List, Optional
import subprocess
import os
import glob
import markdown
from app.core.config import settings
from app.core.data_root import resolve_data_root
from app.core.safe_write import atomic_write, atomic_write_with_backup

router = APIRouter()
SUBSYSTEMS_DIR = settings.SUBSYSTEMS_DIR
NODE_BIN = settings.NODE_BIN
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def _cv_path() -> str:
    """Resolve cv.md path from the data root."""
    data_root = resolve_data_root(PROJECT_ROOT)
    return os.path.join(data_root, "cv.md")


class CVUpdateRequest(BaseModel):
    content: str
    backup: bool = False
    expected: Optional[Dict[str, Any]] = None


@router.get("/")
async def get_cv_content():
    """Read cv.md content. Returns {content, exists}."""
    path = _cv_path()
    try:
        with open(path, "r", encoding="utf-8") as f:
            return {"content": f.read(), "exists": True}
    except FileNotFoundError:
        return {"content": "", "exists": False}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/save")
async def save_cv_content(req: CVUpdateRequest):
    """Save cv.md content with optimistic conflict detection.

    If `expected` is provided and the disk content doesn't match (either
    `exists` flag or `content` text), returns 409 conflict so the client
    can reconcile. Writes atomically with optional backup.
    """
    path = _cv_path()

    # Read current disk state for conflict detection
    disk_exists = False
    disk_content = ""
    try:
        with open(path, "r", encoding="utf-8") as f:
            disk_content = f.read()
            disk_exists = True
    except FileNotFoundError:
        pass
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    # Conflict detection: if caller sent expected state, verify it matches disk
    if req.expected is not None:
        expected_exists = req.expected.get("exists", False)
        expected_content = req.expected.get("content", "")
        if disk_exists != expected_exists or disk_content != expected_content:
            raise HTTPException(
                status_code=409,
                detail={
                    "error": "cv.md has changed since you last read it",
                    "exists": disk_exists,
                    "content": disk_content,
                },
            )

    # Write atomically with optional backup
    try:
        if req.backup and disk_exists:
            atomic_write_with_backup(path, req.content)
        else:
            atomic_write(path, req.content)
        return {"status": "success", "message": "cv.md saved successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/build-preview")
async def build_cv_preview():
    """Build live preview HTML from cv.md using python-markdown."""
    path = _cv_path()
    content = "# Candidate CV"
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()

    try:
        html_content = f"<div style='max-width: 800px; margin: 0 auto; font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 40px; line-height: 1.6; color: #111;'>{markdown.markdown(content)}</div>"
    except Exception:
        html_content = f"<pre>{content}</pre>"

    return {"status": "success", "html": html_content}


@router.get("/download-html")
async def download_cv_html():
    """Download the master CV rendered as a clean HTML file."""
    path = _cv_path()
    content = "# Candidate CV"
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()

    try:
        import markdown
        html_doc = f"<!DOCTYPE html><html><head><meta charset='utf-8'><title>Master CV</title><style>body {{ max-width: 800px; margin: 40px auto; font-family: -apple-system, BlinkMacSystemFont, sans-serif; line-height: 1.6; padding: 0 20px; color: #111; }} h1, h2, h3 {{ border-bottom: 1px solid #eaeaea; padding-bottom: 0.3em; }}</style></head><body>{markdown.markdown(content)}</body></html>"
    except Exception:
        html_doc = f"<body><pre>{content}</pre></body>"

    return HTMLResponse(content=html_doc, media_type="text/html", headers={"Content-Disposition": "attachment; filename=cv_master.html"})


@router.get("/download-pdf")
async def download_cv_pdf():
    """Download the latest compiled CV PDF artifact from the data root output/."""
    data_root = resolve_data_root(PROJECT_ROOT)
    output_dir = os.path.join(data_root, "output")
    if not os.path.exists(output_dir):
        os.makedirs(output_dir, exist_ok=True)

    pdf_files = glob.glob(os.path.join(output_dir, "*.pdf"))
    if not pdf_files:
        # Search anywhere in workspace for a fallback PDF
        search_dirs = [
            os.path.join(data_root, "career-ops-output"),
            os.path.join(data_root, "migration-exports"),
        ]
        for d in search_dirs:
            if os.path.exists(d):
                pdf_files.extend(glob.glob(os.path.join(d, "**", "*.pdf"), recursive=True))

    if pdf_files:
        pdf_files.sort(key=os.path.getmtime, reverse=True)
        return FileResponse(pdf_files[0], media_type="application/pdf", filename="cv_master.pdf")

    raise HTTPException(status_code=404, detail="No compiled PDF CV artifact found. Please run resume generation first.")


# ── Templates ──────────────────────────────────────────────────────

@router.get("/templates/{kind}")
async def list_templates(kind: str):
    """List available CV or cover letter templates from the templates directory."""
    if kind not in ("cv", "cover"):
        raise HTTPException(status_code=400, detail="kind must be 'cv' or 'cover'")

    templates_dir = os.path.join(PROJECT_ROOT, "subsystems", "resume", "templates")
    if not os.path.isdir(templates_dir):
        return {"templates": []}

    templates = []
    for f in os.listdir(templates_dir):
        if kind == "cv" and f.startswith("cv-template") and f.endswith(".html"):
            templates.append(f)
        elif kind == "cover" and f.startswith("cover-letter-template") and f.endswith(".html"):
            templates.append(f)

    return {"templates": sorted(templates)}