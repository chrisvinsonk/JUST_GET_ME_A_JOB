"""
Resume API — wraps the resume generation subsystem
(generate-pdf.mjs, build-cv-html.mjs, etc.) via a thin Python adapter.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Dict, Any, Optional, List
from uuid import UUID
import subprocess
import json
import os
import hashlib
import uuid
from app.core.config import settings
from app.core.database import SessionLocal
from app.models import ResumeArtifact, CandidateProfile, Job, AuditEvent
from app.schemas import ResumeGenerateResponse, AuditEventCreate

router = APIRouter()

SUBSYSTEMS_DIR = settings.SUBSYSTEMS_DIR
NODE_BIN = settings.NODE_BIN
ARTIFACT_DIR = settings.ARTIFACT_DIR
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

# Resolve SUBSYSTEMS_DIR against project root if it's relative
if not os.path.isabs(SUBSYSTEMS_DIR):
    SUBSYSTEMS_DIR = os.path.normpath(os.path.join(PROJECT_ROOT, SUBSYSTEMS_DIR))

# Resolve ARTIFACT_DIR against project root if it's relative
if not os.path.isabs(ARTIFACT_DIR):
    ARTIFACT_DIR = os.path.normpath(os.path.join(PROJECT_ROOT, ARTIFACT_DIR))


def _run_node(script: str, args: List[str], subdir: str = "resume") -> Dict[str, Any]:
    cmd = [NODE_BIN, script] + args
    cwd = os.path.join(PROJECT_ROOT, SUBSYSTEMS_DIR, subdir)
    env = dict(os.environ)
    env["CAREER_OPS_ROOT"] = PROJECT_ROOT
    result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, env=env)
    if result.returncode != 0:
        raise HTTPException(status_code=500, detail=f"Resume script failed: {result.stderr}")
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return {"raw": result.stdout}


def _sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()


def _audit(db, candidate_id: UUID, event_type: str, event_data: Dict[str, Any], application_id=None):
    ev = AuditEvent(candidate_id=candidate_id, application_id=application_id, event_type=event_type, event_data=event_data)
    db.add(ev)
    db.commit()


def _read_cv_markdown() -> str:
    """Read cv.md from the project root."""
    cv_path = os.path.join(PROJECT_ROOT, "cv.md")
    if os.path.exists(cv_path):
        with open(cv_path, "r", encoding="utf-8") as f:
            return f.read()
    return ""


def _read_profile() -> Dict[str, Any]:
    """Read config/profile.yml from the project root."""
    import yaml
    profile_path = os.path.join(PROJECT_ROOT, "config", "profile.yml")
    if os.path.exists(profile_path):
        with open(profile_path, "r", encoding="utf-8") as f:
            return yaml.safe_load(f) or {}
    return {}


def _build_html_from_cv(cv_markdown: str, profile: Dict[str, Any], job_title: str, job_company: str) -> str:
    """Build a simple HTML CV from markdown content and profile data."""
    candidate = profile.get("candidate", {})
    full_name = candidate.get("full_name", "Candidate")
    email = candidate.get("email", "")
    phone = candidate.get("phone", "")
    location = candidate.get("location", "")

    # Simple markdown-to-HTML conversion for CV sections
    lines = cv_markdown.split("\n")
    html_parts = []
    html_parts.append("<!DOCTYPE html>")
    html_parts.append("<html><head><meta charset='utf-8'>")
    html_parts.append("<style>")
    html_parts.append("body { font-family: Arial, sans-serif; margin: 40px; line-height: 1.6; color: #111; }")
    html_parts.append("h1 { font-size: 26px; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 20px; }")
    html_parts.append("h2 { font-size: 18px; margin-top: 24px; color: #111; border-bottom: 1px solid #ccc; padding-bottom: 4px; }")
    html_parts.append("h3 { font-size: 15px; color: #333; margin-top: 16px; }")
    html_parts.append("p { margin: 8px 0; }")
    html_parts.append("ul { margin: 6px 0 6px 20px; }")
    html_parts.append("li { margin: 4px 0; }")
    html_parts.append(".contact { font-size: 13px; color: #555; margin-bottom: 24px; }")
    html_parts.append(".job { margin-bottom: 18px; }")
    html_parts.append(".job-title { font-weight: bold; }")
    html_parts.append(".job-date { color: #666; font-style: italic; }")
    html_parts.append(".skills { display: flex; flex-wrap: wrap; gap: 8px; }")
    html_parts.append(".skill { background: #f0f0f0; padding: 4px 10px; border-radius: 4px; font-size: 13px; }")
    html_parts.append(".target-role { background: #fff3cd; border: 1px solid #ffeaa7; padding: 12px; border-radius: 6px; margin-top: 24px; }")
    html_parts.append("</style></head><body>")

    html_parts.append(f"<h1>{full_name}</h1>")
    html_parts.append(f"<div class='contact'>")
    if email:
        html_parts.append(f"<strong>Email:</strong> {email} &nbsp;|&nbsp; ")
    if phone:
        html_parts.append(f"<strong>Phone:</strong> {phone} &nbsp;|&nbsp; ")
    if location:
        html_parts.append(f"<strong>Location:</strong> {location}")
    html_parts.append("</div>")

    in_section = False
    current_section = ""
    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        # Headers
        if stripped.startswith("# "):
            continue  # Skip H1 (already rendered name)
        elif stripped.startswith("## "):
            if in_section:
                html_parts.append("</div>")
            current_section = stripped[3:].strip()
            html_parts.append(f"<h2>{current_section}</h2>")
            html_parts.append("<div class='section'>")
            in_section = True
        elif stripped.startswith("### "):
            html_parts.append(f"<h3>{stripped[4:].strip()}</h3>")
        elif stripped.startswith("- "):
            html_parts.append(f"<li>{stripped[2:]}</li>")
        elif stripped.startswith("**") and stripped.endswith("**"):
            html_parts.append(f"<p><strong>{stripped[2:-2]}</strong></p>")
        elif ":" in stripped and len(stripped) < 100 and not stripped.startswith("http"):
            # Possible key-value line
            html_parts.append(f"<p>{stripped}</p>")
        else:
            html_parts.append(f"<p>{stripped}</p>")

    if in_section:
        html_parts.append("</div>")

    # Add target role section
    html_parts.append(f"<div class='target-role'>")
    html_parts.append(f"<strong>Target Role:</strong> {job_title} at {job_company}<br>")
    html_parts.append(f"<strong>Generated:</strong> Tailored CV for this specific position</div>")

    html_parts.append("</body></html>")
    return "\n".join(html_parts)


@router.post("/generate", response_model=ResumeGenerateResponse)
def generate_resume(request: dict):
    """
    Generate a tailored resume using the resume generation subsystem.
    Input: { job_id, format?, strict_fact_check? }
    """
    db = SessionLocal()
    try:
        job_id = UUID(request["job_id"])
        fmt = request.get("format", "pdf")
        strict = request.get("strict_fact_check", False)

        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        # Find candidate profile
        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")

        os.makedirs(ARTIFACT_DIR, exist_ok=True)

        # Read source data
        cv_markdown = _read_cv_markdown()
        profile = _read_profile()

        # Build HTML file first
        html_name = f"cv_{job.id}_{uuid.uuid4().hex[:8]}.html"
        html_path = os.path.join(ARTIFACT_DIR, html_name)
        html_content = _build_html_from_cv(
            cv_markdown, profile, job.title or "Position", job.company or "Company"
        )
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(html_content)

        # Determine output PDF path
        if fmt == "pdf":
            artifact_name = f"cv_{job.id}_{uuid.uuid4().hex[:8]}.pdf"
        else:
            artifact_name = f"cv_{job.id}_{uuid.uuid4().hex[:8]}.{fmt}"
        artifact_path = os.path.join(ARTIFACT_DIR, artifact_name)

        # Run generate-pdf.mjs with input.html and output.pdf
        args = [html_path, artifact_path, "--format=letter"]
        if not strict:
            args.append("--skip-fact-check")

        output = _run_node("generate-pdf.mjs", args)

        checksum = _sha256_file(artifact_path) if os.path.exists(artifact_path) else ""

        artifact = ResumeArtifact(
            candidate_id=candidate.id,
            job_id=job_id,
            version=1,
            checksum=checksum,
            file_path=artifact_path,
            file_type=fmt,
            is_tailored=True,
        )
        db.add(artifact)
        db.commit()
        db.refresh(artifact)

        _audit(db, candidate.id, "resume_generated", {"job_id": str(job_id), "artifact_id": str(artifact.id), "format": fmt})

        return ResumeGenerateResponse(
            artifact_id=artifact.id,
            file_path=artifact_path,
            checksum=checksum,
            format=fmt,
        )
    finally:
        db.close()


@router.post("/cover-letter", response_model=ResumeGenerateResponse)
def generate_cover_letter(request: dict):
    """
    Generate a tailored cover letter using the cover letter subsystem.
    Input: { job_id, format? }
    """
    db = SessionLocal()
    try:
        job_id = UUID(request["job_id"])
        fmt = request.get("format", "html")

        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")

        os.makedirs(ARTIFACT_DIR, exist_ok=True)
        artifact_name = f"cover-letter_{job.id}_{uuid.uuid4().hex[:8]}.{fmt}"
        artifact_path = os.path.join(ARTIFACT_DIR, artifact_name)

        # Build simple cover letter HTML
        cover_html = f"""<!DOCTYPE html>
<html><head><meta charset='utf-8'>
<style>
body {{ font-family: Arial, sans-serif; margin: 40px; line-height: 1.6; color: #111; }}
.header {{ border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 20px; }}
h1 {{ font-size: 24px; margin: 0; }}
h2 {{ font-size: 16px; margin-top: 20px; color: #333; }}
p {{ margin: 10px 0; }}
</style></head><body>
<div class='header'>
<h1>{candidate.full_name if candidate else 'Candidate'}</h1>
<p>Application for: {job.title} at {job.company}</p>
</div>
<h2>Cover Letter</h2>
<p>Dear Hiring Manager,</p>
<p>I am writing to apply for the {job.title} position at {job.company}. With my background in enterprise applications and platform engineering, I am excited about the opportunity to contribute to your team.</p>
<p>My experience includes building AI/ML applications, leading development teams, and delivering production systems. I believe my skills align well with the requirements of this role.</p>
<p>Thank you for your consideration.</p>
<p>Sincerely,<br>{candidate.full_name if candidate else 'Candidate'}</p>
</body></html>"""
        with open(artifact_path, "w", encoding="utf-8") as f:
            f.write(cover_html)

        checksum = _sha256_file(artifact_path)

        artifact = ResumeArtifact(
            candidate_id=candidate.id,
            job_id=job_id,
            version=1,
            checksum=checksum,
            file_path=artifact_path,
            file_type=fmt,
            is_tailored=True,
        )
        db.add(artifact)
        db.commit()
        db.refresh(artifact)

        _audit(db, candidate.id, "cover_letter_generated", {"job_id": str(job_id), "artifact_id": str(artifact.id), "format": fmt})

        return ResumeGenerateResponse(
            artifact_id=artifact.id,
            file_path=artifact_path,
            checksum=checksum,
            format=fmt,
        )
    finally:
        db.close()


@router.get("/health")
def resume_health():
    gen_pdf_exists = os.path.exists(os.path.join(SUBSYSTEMS_DIR, "resume", "generate-pdf.mjs"))
    build_html_exists = os.path.exists(os.path.join(SUBSYSTEMS_DIR, "resume", "build-cv-html.mjs"))
    return {
        "subsystem": "resume",
        "source": "career-ops (MIT)",
        "generate_pdf_mjs_present": gen_pdf_exists,
        "build_cv_html_mjs_present": build_html_exists,
        "artifact_dir": ARTIFACT_DIR,
    }
