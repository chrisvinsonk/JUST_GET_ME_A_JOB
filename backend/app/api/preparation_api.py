"""
Preparation API — Replicating Career-Ops interview preparation, story bank parser,
company history insights, ics calendar invite generation, and output file listing.
"""

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from typing import Dict, Any, List, Optional
import subprocess
import os
import re
from app.core.config import settings
from app.core.data_root import resolve_data_root

router = APIRouter()
SUBSYSTEMS_DIR = settings.SUBSYSTEMS_DIR
NODE_BIN = settings.NODE_BIN
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def _data_root() -> str:
    return resolve_data_root(PROJECT_ROOT)


def _get_story_bank_path():
    paths = [
        os.path.join(_data_root(), "interview-prep", "story-bank.md"),
        os.path.join(PROJECT_ROOT, "..", "career-ops", "interview-prep", "story-bank.md"),
        os.path.join(SUBSYSTEMS_DIR, "..", "interview-prep", "story-bank.md")
    ]
    for p in paths:
        if os.path.exists(p):
            return p
    return os.path.join(_data_root(), "interview-prep", "story-bank.md")


FILE_TYPES: Dict[str, str] = {
    ".pdf": "application/pdf",
    ".html": "text/html; charset=utf-8",
    ".md": "text/plain; charset=utf-8",
    ".json": "text/plain; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
}


@router.get("/story-bank", response_model=Dict[str, Any])
def get_story_bank():
    """Read and parse interview-prep/story-bank.md into structured STAR stories."""
    path = _get_story_bank_path()
    if not os.path.exists(path):
        return {"raw": f"No story-bank.md found at {path}.", "stories": []}

    with open(path, "r", encoding="utf-8") as f:
        content = f.read()

    # Parse stories matching ### [Theme] Title or ### Title
    stories = []
    pattern = re.compile(r"###\s+(?:\[(.*?)\])?\s*(.*?)\n(.*?)(?=\n###\s+|\Z)", re.DOTALL)
    matches = pattern.findall(content)

    for theme, title, body in matches:
        fields = {}
        for line in body.split("\n"):
            if "**Source:**" in line:
                fields["source"] = line.replace("**Source:**", "").strip()
            elif "**S (Situation):**" in line or "**Situation:**" in line:
                fields["situation"] = line.split(":", 1)[1].strip()
            elif "**T (Task):**" in line or "**Task:**" in line:
                fields["task"] = line.split(":", 1)[1].strip()
            elif "**A (Action):**" in line or "**Action:**" in line:
                fields["action"] = line.split(":", 1)[1].strip()
            elif "**R (Result):**" in line or "**Result:**" in line:
                fields["result"] = line.split(":", 1)[1].strip()

        stories.append({
            "theme": theme.strip() if theme else "General",
            "title": title.strip(),
            "fields": fields,
            "body": body.strip()
        })

    return {
        "raw": content,
        "stories": stories
    }


@router.post("/story-bank/save")
def save_story_bank(data: Dict[str, str]):
    """Save updated story-bank.md content."""
    path = _get_story_bank_path()
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(data.get("content", ""))
        return {"status": "success", "message": "story-bank.md saved successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def _walk_files(base: str, dir: str, out: List[Dict[str, Any]], recursive: bool, skipped: Dict[str, int], prefix: str):
    """Walk a directory and collect file entries. Mirrors Career-Ops /api/output."""
    try:
        entries = os.listdir(dir)
    except OSError:
        if not os.path.exists(dir):
            return
        skipped["n"] += 1
        return

    for name in entries:
        full = os.path.join(dir, name)
        try:
            if os.path.isdir(full):
                if recursive:
                    _walk_files(base, full, out, True, skipped, prefix)
            elif os.path.isfile(full):
                ext = os.path.splitext(name)[1].lower()
                if ext in FILE_TYPES:
                    rel = os.path.relpath(full, base).replace(os.sep, "/")
                    st = os.stat(full)
                    out.append({
                        "path": f"{prefix}/{rel}",
                        "size": st.st_size,
                        "mtime": st.st_mtime * 1000,
                    })
        except OSError:
            skipped["n"] += 1


def _walk_files_into_tree(base: str, dir: str, children: List[Dict[str, Any]], recursive: bool, skipped: Dict[str, int], prefix: str):
    """Walk a directory and build a nested tree of folders and files."""
    try:
        entries = sorted(os.listdir(dir))
    except OSError:
        if not os.path.exists(dir):
            return
        skipped["n"] += 1
        return

    for name in entries:
        full = os.path.join(dir, name)
        try:
            if os.path.isdir(full):
                node: Dict[str, Any] = {
                    "name": name,
                    "type": "directory",
                    "path": os.path.relpath(full, base).replace(os.sep, "/"),
                    "children": [],
                    "expanded": False,
                }
                if recursive:
                    _walk_files_into_tree(base, full, node["children"], True, skipped, prefix)
                children.append(node)
            elif os.path.isfile(full):
                ext = os.path.splitext(name)[1].lower()
                if ext in FILE_TYPES:
                    rel = os.path.relpath(full, base).replace(os.sep, "/")
                    st = os.stat(full)
                    children.append({
                        "name": name,
                        "type": "file",
                        "path": f"{prefix}/{rel}",
                        "size": st.st_size,
                        "mtime": st.st_mtime * 1000,
                        "ext": ext,
                    })
        except OSError:
            skipped["n"] += 1


@router.get("/output", response_model=Dict[str, Any])
def list_output_files(file: Optional[str] = None):
    """List generated artifacts from output/ (recursive) and interview-prep/ (non-recursive).

    Query ?file=output/x.md serves a single file confined to its folder.
    """
    data_root = _data_root()
    roots = {
        "output": os.path.join(data_root, "output"),
        "interview-prep": os.path.join(data_root, "interview-prep"),
    }

    # Serve a single file
    if file:
        slash = file.index("/") if "/" in file else -1
        prefix = file[:slash] if slash > 0 else ""
        rel = file[slash + 1:] if slash > 0 else file
        base = roots.get(prefix)
        if not base:
            raise HTTPException(status_code=403, detail="forbidden")
        ext = os.path.splitext(rel)[1].lower()
        if ext not in FILE_TYPES:
            raise HTTPException(status_code=415, detail="unsupported")
        full = os.path.normpath(os.path.join(base, rel))
        # Confine to the folder
        real_full = os.path.realpath(full)
        real_base = os.path.realpath(base)
        if not (real_full.startswith(real_base + os.sep) or real_full == real_base):
            raise HTTPException(status_code=404, detail="not found")
        if not os.path.isfile(full):
            raise HTTPException(status_code=404, detail="not found")
        try:
            with open(full, "rb") as f:
                buf = f.read()
        except OSError:
            raise HTTPException(status_code=404, detail="not found")
        headers: Dict[str, str] = {"content-type": FILE_TYPES[ext], "x-content-type-options": "nosniff"}
        if ext == ".html":
            headers["content-security-policy"] = "sandbox"
        return Response(content=buf, media_type=FILE_TYPES[ext], headers=headers)

    # List all files as a directory tree
    tree: List[Dict[str, Any]] = []
    skipped = {"n": 0}
    # output/ is walked recursively; interview-prep/ is walked non-recursively
    # (matches Career-Ops /api/output behaviour)
    output_node: Dict[str, Any] = {
        "name": "output",
        "type": "directory",
        "path": "output",
        "children": [],
        "expanded": True,
    }
    _walk_files_into_tree(roots["output"], roots["output"], output_node["children"], True, skipped, "output")
    tree.append(output_node)
    _build_interview_prep_node(roots["interview-prep"], tree, skipped, "interview-prep")
    return {"tree": tree, "unreadable": skipped["n"]}


def _build_interview_prep_node(base: str, tree: List[Dict[str, Any]], skipped: Dict[str, int], prefix: str):
    """Build a top-level interview-prep node with only its direct children (non-recursive)."""
    try:
        entries = sorted(os.listdir(base))
    except OSError:
        if not os.path.exists(base):
            return
        skipped["n"] += 1
        return

    children: List[Dict[str, Any]] = []
    for name in entries:
        full = os.path.join(base, name)
        try:
            if os.path.isdir(full):
                # Non-recursive: just list the folder as a node without expanding
                children.append({
                    "name": name,
                    "type": "directory",
                    "path": f"{prefix}/{name}",
                    "children": [],
                    "expanded": False,
                })
            elif os.path.isfile(full):
                ext = os.path.splitext(name)[1].lower()
                if ext in FILE_TYPES:
                    st = os.stat(full)
                    children.append({
                        "name": name,
                        "type": "file",
                        "path": f"{prefix}/{name}",
                        "size": st.st_size,
                        "mtime": st.st_mtime * 1000,
                        "ext": ext,
                    })
        except OSError:
            skipped["n"] += 1

    tree.append({
        "name": prefix,
        "type": "directory",
        "path": prefix,
        "children": children,
        "expanded": True,
    })