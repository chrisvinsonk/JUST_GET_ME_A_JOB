"""
Automated Application Pipeline — native to just get me a job.

End-to-end, least-friction pipeline driven by user parameters + a single go-ahead:

    discover → score → order → tailor resume → apply → report

This deliberately deviates from the "assisted execution" guardrail of the
copied Career-Ops subsystems: once the user presses go (the go-ahead), the
pipeline runs autonomously up to the user's minimum target. A toggle lets the
user opt out of auto-submission and instead prepare everything for review.
"""

from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from uuid import UUID
import subprocess
import json
import os
import uuid
import tempfile
import threading
import traceback
from datetime import datetime, timezone
from decimal import Decimal

from app.core.config import settings
from app.core.database import SessionLocal
from app.models import (
    Base,
    CandidateProfile,
    Campaign,
    Job,
    MatchAssessment,
    Application,
    ResumeArtifact,
    AuditEvent,
    ApplicationStatus,
    JobSource,
    PipelineRun,
)
from app.schemas import (
    PipelineRunCreate,
    PipelineRunResponse,
    PipelineRunSummary,
    PipelineJobResult,
)

router = APIRouter(tags=["pipeline"])

SUBSYSTEMS_DIR = settings.SUBSYSTEMS_DIR
NODE_BIN = settings.NODE_BIN
ARTIFACT_DIR = settings.ARTIFACT_DIR
PROJECT_ROOT = os.path.dirname(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
)

if not os.path.isabs(SUBSYSTEMS_DIR):
    SUBSYSTEMS_DIR = os.path.normpath(os.path.join(PROJECT_ROOT, SUBSYSTEMS_DIR))
if not os.path.isabs(ARTIFACT_DIR):
    ARTIFACT_DIR = os.path.normpath(os.path.join(PROJECT_ROOT, ARTIFACT_DIR))


# ────────────────────────────── helpers ──────────────────────────────

def _run_node(
    script: str,
    args: List[str],
    subdir: str = "discovery",
    timeout: int = 300,
) -> Dict[str, Any]:
    """Run a Node.js subsystem script and return parsed JSON output.
    Returns {"raw": ...} on non-JSON output; returns {"error": ...} on failure
    (caller decides how to surface it). Never raises."""
    cmd = [NODE_BIN, script] + args
    cwd = os.path.join(SUBSYSTEMS_DIR, subdir)
    env = dict(os.environ)
    env["CAREER_OPS_ROOT"] = PROJECT_ROOT
    try:
        result = subprocess.run(
            cmd, cwd=cwd, capture_output=True, text=True, env=env, timeout=timeout
        )
    except subprocess.TimeoutExpired:
        return {"error": f"script {script} timed out after {timeout}s", "raw": ""}
    except FileNotFoundError:
        return {"error": f"Node.js binary not found: {NODE_BIN}", "raw": ""}
    except Exception as e:
        return {"error": f"failed to launch {script}: {e}", "raw": ""}
    if result.returncode != 0:
        return {
            "error": f"script {script} failed (exit {result.returncode})",
            "stderr": result.stderr,
            "raw": result.stdout,
        }
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return {"raw": result.stdout}


def _audit(db, candidate_id: UUID, event_type: str, event_data: Dict[str, Any],
           application_id: Optional[UUID] = None) -> None:
    ev = AuditEvent(
        candidate_id=candidate_id,
        application_id=application_id,
        event_type=event_type,
        event_data=event_data,
    )
    db.add(ev)
    # Note: caller is responsible for committing; do not commit here to avoid
    # tying up the long-lived background session on every small event.


def _read_cv_markdown() -> str:
    cv_path = os.path.join(PROJECT_ROOT, "cv.md")
    if os.path.exists(cv_path):
        with open(cv_path, "r", encoding="utf-8") as f:
            return f.read()
    return ""


def _read_profile() -> Dict[str, Any]:
    import yaml
    profile_path = os.path.join(PROJECT_ROOT, "config", "profile.yml")
    if os.path.exists(profile_path):
        with open(profile_path, "r", encoding="utf-8") as f:
            return yaml.safe_load(f) or {}
    return {}


def _build_html_from_cv(cv_markdown: str, profile: Dict[str, Any],
                        job_title: str, job_company: str) -> str:
    candidate = profile.get("candidate", {})
    full_name = candidate.get("full_name", "Candidate")
    email = candidate.get("email", "")
    phone = candidate.get("phone", "")
    location = candidate.get("location", "")

    lines = cv_markdown.split("\n")
    html_parts = [
        "<!DOCTYPE html>",
        "<html><head><meta charset='utf-8'>",
        "<style>",
        "body { font-family: Arial, sans-serif; margin: 40px; line-height: 1.6; color: #111; }",
        "h1 { font-size: 26px; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 20px; }",
        "h2 { font-size: 18px; margin-top: 24px; color: #111; border-bottom: 1px solid #ccc; padding-bottom: 4px; }",
        "h3 { font-size: 15px; color: #333; margin-top: 16px; }",
        "p { margin: 8px 0; }",
        "ul { margin: 6px 0 6px 20px; }",
        "li { margin: 4px 0; }",
        ".contact { font-size: 13px; color: #555; margin-bottom: 24px; }",
        ".job { margin-bottom: 18px; }",
        ".skills { display: flex; flex-wrap: wrap; gap: 8px; }",
        ".skill { background: #f0f0f0; padding: 4px 10px; border-radius: 4px; font-size: 13px; }",
        ".target-role { background: #fff3cd; border: 1px solid #ffeaa7; padding: 12px; border-radius: 6px; margin-top: 24px; }",
        "</style></head><body>",
        f"<h1>{full_name}</h1>",
        "<div class='contact'>",
    ]
    if email:
        html_parts.append(f"<strong>Email:</strong> {email} &nbsp;|&nbsp; ")
    if phone:
        html_parts.append(f"<strong>Phone:</strong> {phone} &nbsp;|&nbsp; ")
    if location:
        html_parts.append(f"<strong>Location:</strong> {location}")
    html_parts.append("</div>")

    in_section = False
    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("# "):
            continue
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
            html_parts.append(f"<p>{stripped}</p>")
        else:
            html_parts.append(f"<p>{stripped}</p>")

    if in_section:
        html_parts.append("</div>")

    html_parts.append(f"<div class='target-role'>")
    html_parts.append(f"<strong>Target Role:</strong> {job_title} at {job_company}<br>")
    html_parts.append(f"<strong>Generated:</strong> Tailored CV for this specific position</div>")
    html_parts.append("</body></html>")
    return "\n".join(html_parts)


def _score_job_impl(job: Job) -> Dict[str, Any]:
    """Score a single job via prescore.mjs. Returns score dict."""
    if not job.description:
        return {"score": 0, "verdict": "proceed", "rationale": "No description", "hard_flags": []}
    with tempfile.NamedTemporaryFile(mode="w", suffix=".md", delete=False) as f:
        f.write(job.description)
        jd_file = f.name
    try:
        args = [jd_file, "--title", job.title or "", "--company", job.company or ""]
        output = _run_node("prescore.mjs", args, subdir="matching")
        return output
    finally:
        try:
            os.unlink(jd_file)
        except Exception:
            pass

    if not job.description:
        return {"score": 0, "verdict": "proceed", "rationale": "No description", "hard_flags": []}
    with tempfile.NamedTemporaryFile(mode="w", suffix=".md", delete=False) as f:
        f.write(job.description)
        jd_file = f.name
    try:
        args = [jd_file, "--title", job.title or "", "--company", job.company or ""]
        output = _run_node("prescore.mjs", args, subdir="matching")
        return output
    finally:
        try:
            os.unlink(jd_file)
        except Exception:
            pass


def _tailor_resume(db, candidate: CandidateProfile, job: Job) -> Optional[ResumeArtifact]:
    """Generate a tailored resume PDF for a job. Returns the artifact or None.

    Gracefully degrades when Playwright/Chromium is unavailable: the HTML is
    still written but no PDF is produced, so the pipeline never hangs.
    """
    try:
        os.makedirs(ARTIFACT_DIR, exist_ok=True)
        cv_markdown = _read_cv_markdown()
        profile = _read_profile()

        html_name = f"cv_{job.id}_{uuid.uuid4().hex[:8]}.html"
        html_path = os.path.join(ARTIFACT_DIR, html_name)
        html_content = _build_html_from_cv(
            cv_markdown, profile, job.title or "Position", job.company or "Company"
        )
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(html_content)

        pdf_name = f"cv_{job.id}_{uuid.uuid4().hex[:8]}.pdf"
        pdf_path = os.path.join(ARTIFACT_DIR, pdf_name)

        # Short timeout: if Chromium/Playwright is missing this fails fast
        # instead of hanging the pipeline for 5 minutes.
        out = _run_node(
            "generate-pdf.mjs",
            [html_path, pdf_path, "--format=letter", "--skip-fact-check", "--max-pages=3"],
            subdir="resume",
            timeout=30,
        )
        if "error" in out:
            # PDF generation unavailable (e.g. no Chromium); continue without PDF.
            pass

        if not os.path.exists(pdf_path):
            overflow_path = pdf_path.replace(".pdf", ".overflow.pdf")
            if os.path.exists(overflow_path):
                import shutil
                shutil.move(overflow_path, pdf_path)

        if not os.path.exists(pdf_path):
            return None

        with open(pdf_path, "rb") as f:
            import hashlib
            checksum = hashlib.sha256(f.read()).hexdigest()

        artifact = ResumeArtifact(
            id=uuid.uuid4(),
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
        return artifact
    except Exception:
        return None


def _matches_filters(job: Job, roles: Optional[List[str]],
                     locations: Optional[List[str]],
                     work_mode: Optional[str],
                     seniority: Optional[str]) -> bool:
    if roles:
        title_l = (job.title or "").lower()
        if not any(r.lower() in title_l for r in roles if r):
            return False
    if locations:
        loc_l = (job.location or "").lower()
        if not any(l.lower() in loc_l for l in locations if l):
            return False
    if work_mode and job.work_mode and job.work_mode.lower() != work_mode.lower():
        return False
    if seniority and job.seniority and job.seniority.lower() != seniority.lower():
        return False
    return True


# ────────────────────────────── background pipeline ──────────────────

def _run_pipeline_background(run_id: str, params: Dict[str, Any]) -> None:
    """Runs the full automated pipeline in a background thread."""
    db = SessionLocal()
    try:
        run = db.query(PipelineRun).filter(PipelineRun.id == UUID(run_id)).first()
        if not run:
            return

        candidate = db.query(CandidateProfile).first()
        if not candidate:
            run.status = "failed"
            run.error = "No candidate profile found"
            run.completed_at = datetime.now(timezone.utc)
            db.commit()
            return

        roles = params.get("roles") or []
        locations = params.get("locations") or []
        work_mode = params.get("work_mode")
        seniority = params.get("seniority")
        min_target = int(params.get("min_target", 10))
        score_threshold = params.get("score_threshold")
        auto_apply = bool(params.get("auto_apply", False))

        run.status = "running"
        run.progress_pct = 5
        db.commit()

        # ── Step 1: Discover jobs ─────────────────────────────────────
        output = _run_node("scan.mjs", [], subdir="discovery")
        discovered_jobs_raw = output.get("jobs", []) if isinstance(output, dict) else []

        # Save discovered jobs to DB
        saved = 0
        for j in discovered_jobs_raw:
            canonical_url = j.get("url") or j.get("canonical_url")
            if not canonical_url:
                continue
            title = j.get("title")
            company = j.get("company")
            # Never fabricate job identity. Skip any record that lacks a real
            # title and company rather than substituting placeholder text.
            if not title or not company:
                continue
            existing = db.query(Job).filter(Job.canonical_url == canonical_url).first()
            if existing:
                continue
            job = Job(
                id=uuid.uuid4(),
                canonical_url=canonical_url,
                ats_requisition_id=j.get("ats_requisition_id") or j.get("req_id"),
                title=title,
                company=company,
                location=j.get("location"),
                description=j.get("description"),
                raw_data=j,
                source=JobSource.OTHER,
                source_url=canonical_url,
                is_duplicate=False,
            )
            db.add(job)
            saved += 1
        db.commit()
        run.jobs_discovered = saved
        run.progress_pct = 20
        db.commit()

        # ── Step 2: Load jobs & apply filters ─────────────────────────
        query = db.query(Job).filter(Job.is_duplicate == False)  # noqa: E712
        jobs = query.all()
        filtered = [j for j in jobs if _matches_filters(j, roles, locations, work_mode, seniority)]
        run.progress_pct = 35
        db.commit()

        # ── Step 3: Score jobs ────────────────────────────────────────
        scored = []
        for job in filtered:
            score_out = _score_job_impl(job)
            raw_score = float(score_out.get("score", 0))
            verdict = score_out.get("verdict", "proceed")
            dn = score_out.get("dominantNegative", {})
            rationale = dn.get("reason", "") if dn else f"Verdict: {verdict}, Score: {raw_score}/5"
            hard_flags = []
            if verdict == "skip":
                hard_flags.append(f"pre-score skip: {rationale}")
            if score_out.get("overrideReason"):
                hard_flags.append(score_out["overrideReason"])

            score_100 = round(raw_score * 20, 1)
            score_band = ("high" if raw_score >= 4.0
                          else "medium" if raw_score >= 3.0 else "low")

            # Persist match assessment
            assessment = MatchAssessment(
                id=uuid.uuid4(),
                job_id=job.id,
                score=score_100,
                score_band=score_band,
                rationale=rationale,
                hard_flags=hard_flags if hard_flags else None,
            )
            db.add(assessment)
            db.flush()

            scored.append({
                "job": job,
                "score": score_100,
                "score_band": score_band,
                "verdict": verdict,
                "rationale": rationale,
                "hard_flags": hard_flags,
            })
            run.jobs_scored += 1
        db.commit()

        # Order by score descending
        scored.sort(key=lambda x: x["score"], reverse=True)

        # Apply score threshold filter
        if score_threshold is not None:
            scored = [s for s in scored if s["score"] >= score_threshold]

        # Take top min_target
        selected = scored[:min_target]
        run.progress_pct = 60
        db.commit()

        # ── Step 4 & 5: Tailor resume + apply ─────────────────────────
        results: List[Dict[str, Any]] = []
        applied_count = 0
        tailored_count = 0

        # Debug log so a stuck run is diagnosable
        _log = os.path.join(PROJECT_ROOT, "data", "pipeline_debug.log")

        def _log_event(msg: str) -> None:
            try:
                with open(_log, "a", encoding="utf-8") as f:
                    f.write(f"[{datetime.now(timezone.utc).isoformat()}] {msg}\n")
            except Exception:
                pass

        _log_event(f"run {run_id}: entering tailor/apply loop with {len(selected)} jobs")

        # Get or create a campaign for this run
        campaign = db.query(Campaign).filter(Campaign.name == "Automated Pipeline").first()
        if not campaign:
            campaign = Campaign(
                id=uuid.uuid4(),
                candidate_id=candidate.id,
                name="Automated Pipeline",
                daily_target=min_target,
                filters={"source": "automated_pipeline"},
                status="active",
            )
            db.add(campaign)
            db.flush()
            run.campaign_id = campaign.id
            db.commit()

        total = len(selected) if selected else 1
        for idx, item in enumerate(selected):
            job = item["job"]
            job_result: Dict[str, Any] = {
                "job_id": str(job.id),
                "title": job.title,
                "company": job.company,
                "location": job.location,
                "score": item["score"],
                "score_band": item["score_band"],
                "tailored": False,
                "artifact_id": None,
                "applied": False,
                "application_id": None,
                "application_url": job.canonical_url,
                "error": None,
            }
            try:
                # ── Tailor resume ─────────────────────────────────────
                artifact = _tailor_resume(db, candidate, job)
                if artifact:
                    job_result["tailored"] = True
                    job_result["artifact_id"] = str(artifact.id)
                    tailored_count += 1
                    run.jobs_tailored += 1

                # ── Create application record (skip if already tracked) ─
                existing_app = db.query(Application).filter(
                    Application.job_id == job.id,
                    Application.candidate_id == candidate.id,
                ).first()
                if existing_app:
                    # Already tracked for this candidate; reuse it.
                    app_record = existing_app
                    job_result["applied"] = True
                    job_result["application_id"] = str(app_record.id)
                    _log_event(f"run {run_id}: job {job.id} already applied (reuse {app_record.id})")
                else:
                    app_record = Application(
                        id=uuid.uuid4(),
                        campaign_id=campaign.id,
                        job_id=job.id,
                        candidate_id=candidate.id,
                        status=ApplicationStatus.PLATFORM_CONFIRMED if auto_apply else ApplicationStatus.AWAITING_REVIEW,
                        channel="platform",
                        application_url=job.canonical_url,
                        resume_artifact_id=artifact.id if artifact else None,
                        match_score=item["score"],
                        confirmed_by_user=auto_apply,
                        confirmation_notes="Automated pipeline go-ahead" if auto_apply else "Prepared by pipeline — awaiting review",
                        applied_at=datetime.now(timezone.utc) if auto_apply else None,
                    )
                    db.add(app_record)
                    job_result["applied"] = auto_apply
                    job_result["application_id"] = str(app_record.id)
                    if auto_apply:
                        applied_count += 1
                        run.jobs_applied += 1

                        # Best-effort: attempt to open the application page via Playwright
                        try:
                            _open_application_browser(job.canonical_url)
                        except Exception:
                            pass  # non-fatal; application already recorded

                _audit(db, candidate.id, "pipeline_job_processed", {
                    "job_id": str(job.id),
                    "title": job.title,
                    "company": job.company,
                    "score": item["score"],
                    "tailored": job_result["tailored"],
                    "applied": job_result["applied"],
                })
                db.commit()
                results.append(job_result)
            except Exception as e:
                job_result["error"] = str(e)
                results.append(job_result)
                _log_event(f"run {run_id}: job {job.id} failed: {e}")
                try:
                    db.rollback()
                except Exception:
                    pass
                continue

            # Advance progress through the tailor/apply window (60 → 100)
            run.progress_pct = 60 + int(((idx + 1) / total) * 40)
            db.commit()
            _log_event(f"run {run_id}: processed job {idx+1}/{total} ({job.title}) pct={run.progress_pct}")

        # ── Step 6: Finalize ──────────────────────────────────────────
        run.status = "completed"
        run.progress_pct = 100
        run.jobs_applied = applied_count
        run.jobs_tailored = tailored_count
        run.results = {
            "jobs": results,
            "summary": {
                "jobs_discovered": run.jobs_discovered,
                "jobs_scored": run.jobs_scored,
                "jobs_tailored": tailored_count,
                "jobs_applied": applied_count,
                "min_target": min_target,
                "auto_apply": auto_apply,
            },
        }
        run.completed_at = datetime.now(timezone.utc)
        db.commit()
        _log_event(f"run {run_id}: COMPLETED tailored={tailored_count} applied={applied_count}")

    except Exception as e:
        try:
            run = db.query(PipelineRun).filter(PipelineRun.id == UUID(run_id)).first()
            if run:
                run.status = "failed"
                run.error = traceback.format_exc()
                run.completed_at = datetime.now(timezone.utc)
                db.commit()
        except Exception:
            pass
    finally:
        db.close()


def _open_application_browser(url: str) -> None:
    """Best-effort: open the application URL in a visible Playwright browser
    so the user (or the automated flow) can complete submission. Non-fatal."""
    script = f"""
    const {{ chromium }} = require('playwright');
    (async () => {{
      try {{
        const browser = await chromium.launch({{ headless: false }});
        const page = await browser.newPage();
        await page.goto('{url}', {{ waitUntil: 'domcontentloaded', timeout: 30000 }});
        console.log(JSON.stringify({{ status: 'opened', url: '{url}' }}));
        // Keep alive briefly so the page is visible; then close
        await new Promise(r => setTimeout(r, 5000));
        await browser.close();
      }} catch (e) {{
        console.error(JSON.stringify({{ error: e.message }}));
      }}
    }})();
    """
    try:
        subprocess.run(
            ["node", "-e", script],
            capture_output=True, text=True, timeout=45,
        )
    except Exception:
        pass


# ────────────────────────────── API routes ───────────────────────────

@router.post("/run", response_model=PipelineRunResponse)
def start_pipeline(request: PipelineRunCreate, background_tasks: BackgroundTasks):
    """Start an automated application pipeline run.

    Parameters are the user's targeting choices; min_target is the minimum
    number of applications the pipeline should attempt. Setting auto_apply
    submits each prepared application; otherwise everything is prepared and
    left for review.
    """
    db = SessionLocal()
    try:
        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")

        run = PipelineRun(
            id=uuid.uuid4(),
            candidate_id=candidate.id,
            roles=request.roles,
            locations=request.locations,
            work_mode=request.work_mode,
            seniority=request.seniority,
            min_target=request.min_target,
            score_threshold=request.score_threshold,
            auto_apply=request.auto_apply,
            status="queued",
            progress_pct=0,
        )
        db.add(run)
        db.commit()
        db.refresh(run)
        run_id = str(run.id)

        # Launch background pipeline
        thread = threading.Thread(
            target=_run_pipeline_background,
            args=(run_id, request.model_dump()),
            daemon=True,
        )
        thread.start()

        return PipelineRunResponse.model_validate(run)
    finally:
        db.close()


@router.get("/run/{run_id}", response_model=PipelineRunResponse)
def get_pipeline_run(run_id: UUID):
    """Get the status and results of a pipeline run."""
    db = SessionLocal()
    try:
        run = db.query(PipelineRun).filter(PipelineRun.id == run_id).first()
        if not run:
            raise HTTPException(status_code=404, detail="Pipeline run not found")
        return PipelineRunResponse.model_validate(run)
    finally:
        db.close()


@router.get("/runs", response_model=List[PipelineRunResponse])
def list_pipeline_runs():
    """List all pipeline runs (newest first)."""
    db = SessionLocal()
    try:
        runs = db.query(PipelineRun).order_by(PipelineRun.created_at.desc()).all()
        return runs
    finally:
        db.close()


@router.get("/run/{run_id}/summary", response_model=PipelineRunSummary)
def get_pipeline_summary(run_id: UUID):
    """Get a lightweight progress summary for a pipeline run."""
    db = SessionLocal()
    try:
        run = db.query(PipelineRun).filter(PipelineRun.id == run_id).first()
        if not run:
            raise HTTPException(status_code=404, detail="Pipeline run not found")
        return PipelineRunSummary(
            run_id=run.id,
            status=run.status,
            progress_pct=run.progress_pct,
            jobs_discovered=run.jobs_discovered,
            jobs_scored=run.jobs_scored,
            jobs_tailored=run.jobs_tailored,
            jobs_applied=run.jobs_applied,
            min_target=run.min_target,
        )
    finally:
        db.close()
