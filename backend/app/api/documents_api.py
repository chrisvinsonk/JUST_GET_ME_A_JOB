"""
Documents & Artifacts API — Replicating Career-Ops Documents page:
- Scanning data/output/ for generated CVs and cover letters
- Reading data/pdf-index.tsv manifest for metadata (reportId, date, format, kind)
- Serving PDF artifacts by base64url ID, confined to output/
"""

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from typing import Dict, Any, List, Optional
import os
import base64
import glob
from urllib.parse import urlparse
from app.core.config import settings
from app.core.data_root import resolve_data_root

router = APIRouter()
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def _data_root() -> str:
    return resolve_data_root(PROJECT_ROOT)


def _output_dir() -> str:
    return os.path.join(_data_root(), "output")


def _manifest_path() -> str | None:
    p = os.path.join(_data_root(), "data", "pdf-index.tsv")
    return p if os.path.exists(p) else None


def _encode_id(filename: str) -> str:
    return base64.urlsafe_b64encode(filename.encode("utf-8")).rstrip(b"=").decode("ascii")


def _decode_id(id_str: str) -> str:
    # Add padding back
    padding = 4 - len(id_str) % 4
    if padding != 4:
        id_str += "=" * padding
    return base64.urlsafe_b64decode(id_str.encode("ascii")).decode("utf-8")


def _is_contained(abs_path: str, root: str) -> bool:
    """True when abs_path is a regular file contained under root (no symlink escape)."""
    try:
        if not os.path.isfile(abs_path):
            return False
        # Reject symlinks
        if os.path.islink(abs_path):
            return False
        real_abs = os.path.realpath(abs_path)
        real_root = os.path.realpath(root)
        return real_abs.startswith(real_root + os.sep) or real_abs == real_root
    except OSError:
        return False


def _parse_manifest(manifest_path: str | None) -> Dict[str, Dict[str, Any]]:
    """Parse pdf-index.tsv into a map: pdf_abs_path -> {reportId, date, format, kind}."""
    rows: Dict[str, Dict[str, Any]] = {}
    if not manifest_path:
        return rows
    try:
        with open(manifest_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                parts = line.split("\t")
                if len(parts) >= 6:
                    report_num, pdf_path, html_path, format_type, date_str, kind = parts[:6]
                    pdf_abs = os.path.normpath(os.path.join(_data_root(), pdf_path))
                    rows[pdf_abs] = {
                        "reportId": report_num,
                        "date": date_str,
                        "format": format_type,
                        "kind": kind,
                    }
    except OSError:
        pass
    return rows


def _classify_kind(filename: str, manifest_kind: str | None) -> str:
    if manifest_kind and manifest_kind in ("cv", "cover", "unknown"):
        return manifest_kind
    name = filename.lower().replace(".pdf", "")
    if name.startswith("cv-"):
        return "cv"
    if name.startswith("cover") or name.endswith("-cover") or name.endswith("_cover"):
        return "cover"
    return "unknown"


@router.get("/list", response_model=Dict[str, Any])
def list_documents():
    """Scan output/ for PDFs, enrich with manifest metadata, return shaped list."""
    out_dir = _output_dir()
    manifest = _parse_manifest(_manifest_path())

    if not os.path.isdir(out_dir):
        return {"documents": []}

    documents: List[Dict[str, Any]] = []
    for filename in os.listdir(out_dir):
        if not filename.lower().endswith(".pdf"):
            continue
        abs_path = os.path.join(out_dir, filename)
        if not _is_contained(abs_path, out_dir):
            continue

        try:
            mtime_ms = os.path.getmtime(abs_path) * 1000
        except OSError:
            continue

        meta = manifest.get(abs_path, {})
        kind = _classify_kind(filename, meta.get("kind"))

        documents.append({
            "id": _encode_id(filename),
            "filename": filename,
            "kind": kind,
            "date": meta.get("date"),
            "reportId": meta.get("reportId"),
            "format": meta.get("format"),
            "mtimeMs": mtime_ms,
            "company": "",  # resolved by frontend from tracker if needed
            "role": "",
            "title": filename.replace(".pdf", "").replace("-", " ").title(),
        })

    # Sort newest first by mtime, tie-break alphabetically
    documents.sort(key=lambda d: (-d["mtimeMs"], d["filename"]))
    return {"documents": documents}


@router.get("/open-pdf")
def open_pdf(id: str):
    """Serve a PDF artifact by base64url ID, confined to output/."""
    try:
        filename = _decode_id(id)
    except Exception:
        raise HTTPException(status_code=400, detail="invalid document identifier")

    out_dir = _output_dir()
    abs_path = os.path.normpath(os.path.join(out_dir, filename))
    if not _is_contained(abs_path, out_dir):
        raise HTTPException(status_code=404, detail="document unavailable")

    try:
        with open(abs_path, "rb") as f:
            buf = f.read()
    except OSError:
        raise HTTPException(status_code=404, detail="could not read the PDF")

    return Response(
        content=buf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )