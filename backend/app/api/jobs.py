"""
Jobs API — normalized, deduplicated job listings with canonical schemas.
"""

from fastapi import APIRouter, HTTPException, Query, Request
from typing import List, Optional
from uuid import UUID
from sqlalchemy import func
from app.core.database import SessionLocal
from app.models import Job, MatchAssessment, Application, Campaign, ResumeArtifact, CandidateProfile, ApplicationStatus, JobSource
from app.schemas import JobResponse, MatchAssessmentResponse
from app.api.resume import _build_html_from_cv, _read_cv_markdown, _read_profile
import tempfile, os, uuid, json, hashlib
from datetime import datetime, timezone

router = APIRouter()


def _canonicalize_url(url: str) -> str:
    """Canonicalize a job URL for dedup: strip tracking params, normalize host."""
    from urllib.parse import urlparse, parse_qs, urlunparse
    try:
        p = urlparse(url)
        # Remove common tracking/query params
        drop = {"utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref", "source"}
        qs = {k: v for k, v in parse_qs(p.query).items() if k not in drop}
        # Rebuild query
        new_query = "&".join(f"{k}={v[0]}" for k, v in qs.items()) if qs else ""
        canonical = urlunparse((p.scheme, p.netloc.lower(), p.path.rstrip("/"), "", new_query, ""))
        return canonical
    except Exception:
        return url


def _fuzzy_similarity(a: str, b: str) -> float:
    """
    Compute fuzzy similarity between two strings (0.0 to 1.0).
    Uses a simple token-based Jaccard-like similarity with length penalty.
    Secondary signal for dedup when canonical URLs/ATS IDs don't match.
    """
    if not a or not b:
        return 0.0

    a_norm = a.lower().strip()
    b_norm = b.lower().strip()

    if a_norm == b_norm:
        return 1.0

    # Tokenize into words
    import re
    a_tokens = set(re.findall(r'\w+', a_norm))
    b_tokens = set(re.findall(r'\w+', b_norm))

    if not a_tokens or not b_tokens:
        return 0.0

    intersection = len(a_tokens & b_tokens)
    union = len(a_tokens | b_tokens)

    jaccard = intersection / union if union > 0 else 0.0

    # Length penalty: very different lengths reduce similarity
    len_ratio = min(len(a_norm), len(b_norm)) / max(len(a_norm), len(b_norm)) if max(len(a_norm), len(b_norm)) > 0 else 0.0

    return round(jaccard * 0.7 + len_ratio * 0.3, 4)


@router.get("/", response_model=List[JobResponse])
def list_jobs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    company: Optional[str] = None,
    status: Optional[str] = None,
    min_score: Optional[float] = Query(None, ge=0, le=100),
    include_duplicates: bool = Query(False, description="Include duplicate jobs"),
):
    """List jobs with optional filtering."""
    db = SessionLocal()
    try:
        query = db.query(Job)
        if company:
            query = query.filter(Job.company.ilike(f"%{company}%"))
        if not include_duplicates:
            query = query.filter(Job.is_duplicate == False)  # noqa: E712
        if min_score is not None:
            query = query.join(MatchAssessment).filter(MatchAssessment.score >= min_score)
        jobs = query.offset(skip).limit(limit).all()
        return jobs
    finally:
        db.close()


@router.post("/deduplicate", response_model=dict)
def deduplicate_jobs(
    fuzzy_threshold: float = Query(0.85, ge=0, le=1, description="Fuzzy similarity threshold for title+company matching"),
):
    """
    Run deduplication: match by canonical URL and ATS requisition ID,
    plus fuzzy description similarity as a secondary signal.
    """
    db = SessionLocal()
    try:
        jobs = db.query(Job).filter(Job.is_duplicate == False).all()  # noqa: E712
        deduped = 0
        canonical_map: dict = {}  # canonical_url -> job id
        req_map: dict = {}  # ats_requisition_id -> job id
        title_company_map: dict = {}  # (company, title) -> list of (job_id, fuzzy_score)

        for job in jobs:
            canonical_url = _canonicalize_job_url(job)
            is_dup = False
            dup_of = None

            # Check by canonical URL (primary signal)
            if canonical_url and canonical_url in canonical_map:
                is_dup = True
                dup_of = canonical_map[canonical_url]
            # Check by ATS requisition ID (primary signal)
            elif job.ats_requisition_id and job.ats_requisition_id in req_map:
                is_dup = True
                dup_of = req_map[job.ats_requisition_id]
            else:
                # Fuzzy description similarity as secondary signal
                key = (job.company or "", job.title or "")
                if key in title_company_map:
                    for existing_id, existing_title, existing_company in title_company_map[key]:
                        sim = _fuzzy_similarity(job.title or "", existing_title)
                        if sim >= fuzzy_threshold:
                            is_dup = True
                            dup_of = existing_id
                            break

            if is_dup:
                job.is_duplicate = True
                job.duplicate_of = dup_of
                deduped += 1
            else:
                if canonical_url:
                    canonical_map[canonical_url] = job.id
                if job.ats_requisition_id:
                    req_map[job.ats_requisition_id] = job.id
                key = (job.company or "", job.title or "")
                title_company_map.setdefault(key, []).append((job.id, job.title or "", job.company or ""))

        db.commit()
        return {
            "deduplicated": deduped,
            "total": len(jobs),
            "fuzzy_threshold": fuzzy_threshold,
        }
    finally:
        db.close()


def _canonicalize_job_url(job: Job) -> Optional[str]:
    """Build a canonical key for a job: canonical_url or company+title+location."""
    if job.canonical_url:
        return _canonicalize_url(job.canonical_url)
    # Fallback: company + title + location
    if job.company and job.title:
        return f"{job.company.lower().strip()}::{job.title.lower().strip()}::{ (job.location or '').lower().strip()}"
    return None


@router.get("/{job_id}", response_model=JobResponse)
def get_job(job_id: UUID):
    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        return job
    finally:
        db.close()


@router.get("/{job_id}/match", response_model=Optional[MatchAssessmentResponse])
def get_job_match(job_id: UUID):
    """Get the match assessment for a job."""
    db = SessionLocal()
    try:
        assessment = db.query(MatchAssessment).filter(MatchAssessment.job_id == job_id).first()
        return assessment
    finally:
        db.close()


@router.post("/{job_id}/match", response_model=MatchAssessmentResponse)
def score_job_endpoint(job_id: UUID, request: dict):
    """Score a job using the copied matching subsystem."""
    profile_id = request.get("profile_id")
    import tempfile
    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        # prescore.mjs takes JD text as an operand (file path or - for stdin)
        # Write JD to temp file and pass as operand
        with tempfile.NamedTemporaryFile(mode="w", suffix=".md", delete=False) as f:
            f.write(job.description or "")
            jd_file = f.name

        args = [jd_file, "--title", job.title or "", "--company", job.company or ""]
        output = _run_node("prescore.mjs", args)

        # Clean up temp file
        import os
        try:
            os.unlink(jd_file)
        except Exception:
            pass

        from decimal import Decimal
        # prescore outputs score out of 5; convert to 0-100 scale
        raw_score = float(output.get("score", 0))
        score = Decimal(str(round(raw_score * 20, 1)))  # 5.0 -> 100, 0.0 -> 0
        verdict = output.get("verdict", "proceed")
        rationale = output.get("dominantNegative", {}).get("reason", "") if output.get("dominantNegative") else f"Verdict: {verdict}, Score: {raw_score}/5"
        hard_flags = []
        if verdict == "skip":
            hard_flags.append(f"pre-score skip: {rationale}")
        if output.get("overrideReason"):
            hard_flags.append(output["overrideReason"])

        score_band = "high" if raw_score >= 4.0 else ("medium" if raw_score >= 3.0 else "low")

        assessment = MatchAssessment(
            job_id=job_id,
            score=score,
            score_band=score_band,
            rationale=rationale,
            hard_flags=hard_flags,
        )
        db.add(assessment)
        db.commit()
        db.refresh(assessment)
        return assessment
    finally:
        db.close()


def _run_node(script: str, args: List[str], subdir: str = "matching") -> dict:
    import subprocess, json, os
    from app.core.config import settings
    cmd = [settings.NODE_BIN, script] + args
    env = dict(os.environ)
    # CAREER_OPS_ROOT must point to the project root (where config/profile.yml and cv.md live),
    # not to the subsystems dir, so prescore.mjs can find user config files.
    project_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
    env["CAREER_OPS_ROOT"] = project_root
    # Resolve SUBSYSTEMS_DIR against project root
    subsystems_dir = settings.SUBSYSTEMS_DIR
    if not os.path.isabs(subsystems_dir):
        subsystems_dir = os.path.normpath(os.path.join(project_root, subsystems_dir))
    result = subprocess.run(cmd, cwd=os.path.join(subsystems_dir, subdir), capture_output=True, text=True, env=env)
    if result.returncode != 0:
        raise HTTPException(status_code=500, detail=f"Matching script failed: {result.stderr}")
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return {"raw": result.stdout}


# ── Automated Pipeline ─────────────────────────────────────────────────

@router.post("/pipeline/run")
async def run_pipeline(request: Request):
    """
    Automated end-to-end pipeline for a single job posting.

    Steps:
      1. Create/get Job from URL or manual input
      2. Score via prescore.mjs (heuristic, zero-token)
      3. Generate tailored resume (HTML → PDF via generate-pdf.mjs)
      4. Evaluate via Hiring Agent (LLM-based)
      5. Create Application record (DISCOVERED status — user confirms submission)
      6. Create MatchAssessment record

    Body: { url?, title?, company?, location?, description?, role_name? }
    Returns: { job, score, resume_artifact, evaluation, application }
    """
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="bad json")

    if not payload or not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="pipeline request must be an object")

    url = payload.get("url")
    title = payload.get("title", "")
    company = payload.get("company", "")
    location = payload.get("location")
    description = payload.get("description", "")
    role_name = payload.get("role_name", "software_engineering_intern")

    db = SessionLocal()
    try:
        # ── Step 1: Get or create Job ──────────────────────────────────
        job = None
        if url:
            canonical_url = _canonicalize_url(url)
            job = db.query(Job).filter(Job.canonical_url == canonical_url).first()

        if not job:
            # Never fabricate job identity. A manual job must supply a real
            # title and company; reject rather than substituting placeholders.
            if not title or not company:
                raise HTTPException(
                    status_code=400,
                    detail="job title and company are required and must not be empty",
                )
            job = Job(
                id=UUID(bytes=uuid.uuid4().bytes),
                canonical_url=url or f"manual:{uuid.uuid4()}",
                ats_requisition_id=payload.get("ats_requisition_id"),
                title=title,
                company=company,
                location=location,
                description=description,
                source=JobSource.OTHER if not url else JobSource.OTHER,
                source_url=url,
                is_duplicate=False,
            )
            db.add(job)
            db.flush()

        # ── Step 2: Get candidate profile ──────────────────────────────
        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")

        # ── Step 3: Get or create Campaign ─────────────────────────────
        campaign = db.query(Campaign).filter(Campaign.name == "Auto Pipeline").first()
        if not campaign:
            campaign = Campaign(
                id=UUID(bytes=uuid.uuid4().bytes),
                candidate_id=candidate.id,
                name="Auto Pipeline",
                daily_target=50,
                filters={"source": "pipeline"},
                status="active",
            )
            db.add(campaign)
            db.flush()

        # ── Step 4: Score via prescore.mjs ─────────────────────────────
        score_result = None
        if description:
            with tempfile.NamedTemporaryFile(mode="w", suffix=".md", delete=False) as f:
                f.write(description)
                jd_file = f.name
            try:
                args = [jd_file, "--title", title or "", "--company", company or ""]
                score_result = _run_node("prescore.mjs", args)
            finally:
                try:
                    os.unlink(jd_file)
                except Exception:
                    pass

        raw_score = 0
        verdict = "proceed"
        rationale = "No score available"
        hard_flags = []
        if score_result:
            raw_score = float(score_result.get("score", 0))
            verdict = score_result.get("verdict", "proceed")
            dn = score_result.get("dominantNegative", {})
            rationale = dn.get("reason", "") if dn else f"Verdict: {verdict}, Score: {raw_score}/5"
            if verdict == "skip":
                hard_flags.append(f"pre-score skip: {rationale}")
            if score_result.get("overrideReason"):
                hard_flags.append(score_result["overrideReason"])

        # Convert 0-5 to 0-100
        score_100 = round(raw_score * 20, 1)
        score_band = "high" if raw_score >= 4.0 else ("medium" if raw_score >= 3.0 else "low")

        # ── Step 5: Create MatchAssessment ─────────────────────────────
        assessment = MatchAssessment(
            id=UUID(bytes=uuid.uuid4().bytes),
            job_id=job.id,
            score=score_100,
            score_band=score_band,
            rationale=rationale,
            hard_flags=hard_flags if hard_flags else None,
        )
        db.add(assessment)
        db.flush()

        # ── Step 6: Generate tailored resume (HTML → PDF) ──────────────
        artifact = None
        try:
            cv_markdown = _read_cv_markdown()
            profile = _read_profile()

            from app.api.resume import ARTIFACT_DIR, PROJECT_ROOT
            os.makedirs(ARTIFACT_DIR, exist_ok=True)

            html_name = f"cv_{job.id}_{uuid.uuid4().hex[:8]}.html"
            html_path = os.path.join(ARTIFACT_DIR, html_name)
            html_content = _build_html_from_cv(
                cv_markdown, profile, job.title or "Position", job.company or "Company"
            )
            with open(html_path, "w", encoding="utf-8") as f:
                f.write(html_content)

            pdf_name = f"cv_{job.id}_{uuid.uuid4().hex[:8]}.pdf"
            pdf_path = os.path.join(ARTIFACT_DIR, pdf_name)

            args = [html_path, pdf_path, "--format=letter", "--skip-fact-check", "--max-pages=3"]
            _run_node("generate-pdf.mjs", args, subdir="resume")

            # Check if PDF was created (handle overflow PDFs)
            if not os.path.exists(pdf_path):
                overflow_path = pdf_path.replace(".pdf", ".overflow.pdf")
                if os.path.exists(overflow_path):
                    import shutil
                    shutil.move(overflow_path, pdf_path)

            with open(pdf_path, "rb") as f:
                checksum = hashlib.sha256(f.read()).hexdigest()

            artifact = ResumeArtifact(
                id=UUID(bytes=uuid.uuid4().bytes),
                candidate_id=candidate.id,
                job_id=job.id,
                version=1,
                checksum=checksum,
                file_path=pdf_path,
                file_type="pdf",
                is_tailored=True,
            )
            db.add(artifact)
            db.flush()
        except Exception as e:
            # Resume generation failure is non-fatal; continue without artifact
            import traceback
            traceback.print_exc()

        # ── Step 7: Evaluate via Hiring Agent ──────────────────────────
        evaluation = None
        if artifact:
            try:
                from integrations.hiring_agent.service.evaluator_service import EvaluationService
                import sys
                _ha_upstream = os.path.join(
                    os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))),
                    "integrations", "hiring_agent", "upstream",
                )
                if _ha_upstream not in sys.path:
                    sys.path.insert(0, _ha_upstream)

                ev_service = EvaluationService(db)
                eval_result = ev_service.evaluate_resume(
                    resume_artifact_id=str(artifact.id),
                    job_id=str(job.id),
                    role_name=role_name,
                )
                evaluation = eval_result
            except Exception as e:
                # Evaluation failure is non-fatal; continue without evaluation
                import traceback
                traceback.print_exc()

        # ── Step 8: Create Application record ──────────────────────────
        app_record = Application(
            id=UUID(bytes=uuid.uuid4().bytes),
            campaign_id=campaign.id,
            job_id=job.id,
            candidate_id=candidate.id,
            status=ApplicationStatus.DISCOVERED,
            channel="platform",
            application_url=url,
            resume_artifact_id=artifact.id if artifact else None,
            match_score=score_100,
        )
        db.add(app_record)
        db.flush()

        # ── Step 8: Commit ─────────────────────────────────────────────
        db.commit()

        return {
            "job": {
                "id": str(job.id),
                "title": job.title,
                "company": job.company,
                "location": job.location,
                "canonical_url": job.canonical_url,
            },
            "score": {
                "raw": raw_score,
                "score_100": score_100,
                "band": score_band,
                "verdict": verdict,
                "rationale": rationale,
                "hard_flags": hard_flags,
            },
            "resume_artifact": {
                "id": str(artifact.id),
                "file_path": artifact.file_path,
                "checksum": artifact.checksum,
                "file_type": artifact.file_type,
            } if artifact else None,
            "match_assessment": {
                "id": str(assessment.id),
                "score": str(assessment.score),
                "score_band": assessment.score_band,
                "rationale": assessment.rationale,
                "hard_flags": assessment.hard_flags,
            },
            "evaluation": evaluation,
            "application": {
                "id": str(app_record.id),
                "status": app_record.status,
                "channel": app_record.channel,
            },
        }
    finally:
        db.close()
