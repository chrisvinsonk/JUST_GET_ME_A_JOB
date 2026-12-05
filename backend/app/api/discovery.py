"""
Discovery API — wraps the job discovery subsystem
(scan.mjs, discover-ats.mjs, providers/) via a thin Python adapter.
Saves discovered jobs to the database and runs deduplication.
"""

from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from uuid import UUID
import subprocess
import json
import os
import uuid
from datetime import datetime
from decimal import Decimal
from app.core.config import settings
from app.core.database import SessionLocal
from app.models import Job, MatchAssessment, Campaign, Application, AuditEvent, CandidateProfile, ReviewQueue, ApplicationStatus
from app.schemas import JobResponse, DiscoveryResponse, AuditEventCreate

router = APIRouter()

SUBSYSTEMS_DIR = settings.SUBSYSTEMS_DIR
NODE_BIN = settings.NODE_BIN
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

# Resolve SUBSYSTEMS_DIR against project root if it's relative
if not os.path.isabs(SUBSYSTEMS_DIR):
    SUBSYSTEMS_DIR = os.path.normpath(os.path.join(PROJECT_ROOT, SUBSYSTEMS_DIR))


def _run_node(script: str, args: List[str], subdir: str = "discovery") -> Dict[str, Any]:
    """Run a Node.js script and parse JSON output."""
    cmd = [NODE_BIN, script] + args
    cwd = os.path.join(SUBSYSTEMS_DIR, subdir)
    env = dict(os.environ)
    env["CAREER_OPS_ROOT"] = PROJECT_ROOT
    result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, env=env)
    if result.returncode != 0:
        raise HTTPException(status_code=500, detail=f"Discovery script failed: {result.stderr}")
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return {"raw": result.stdout}


def _audit(db, candidate_id: UUID, event_type: str, event_data: Dict[str, Any], application_id=None):
    ev = AuditEvent(
        candidate_id=candidate_id,
        application_id=application_id,
        event_type=event_type,
        event_data=event_data,
    )
    db.add(ev)
    db.commit()


@router.post("/scan", response_model=DiscoveryResponse)
def scan_jobs(request: dict):
    """
    Run job discovery using scan.mjs.
    Parses output for job data, saves to database, runs deduplication.
    """
    dry_run = request.get("dry_run", False)
    campaign_id = request.get("campaign_id")

    args = []
    if dry_run:
        args.append("--dry-run")
    output = _run_node("scan.mjs", args)
    jobs_found = output.get("jobs_found", 0)
    companies_resolved = output.get("companies_resolved", 0)

    # Try to extract job listings from output
    discovered_jobs = output.get("jobs", [])

    db = SessionLocal()
    saved = 0
    try:
        # Get candidate profile
        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")

        # Get or create campaign
        campaign = None
        if campaign_id:
            campaign = db.query(Campaign).filter(Campaign.id == UUID(campaign_id)).first()
        if not campaign:
            campaign = db.query(Campaign).filter(Campaign.name == "Historical Applications (imported)").first()
        if not campaign:
            campaign = Campaign(
                candidate_id=candidate.id,
                name="Auto-discovered Campaign",
                daily_target=settings.DEFAULT_DAILY_TARGET,
                filters={"source": "scan"},
                status="active",
            )
            db.add(campaign)
            db.flush()

        for j in discovered_jobs:
            # Check if job already exists (by canonical URL)
            canonical_url = j.get("url") or j.get("canonical_url")
            if not canonical_url:
                continue

            existing = db.query(Job).filter(Job.canonical_url == canonical_url).first()
            if existing:
                continue

            title = j.get("title")
            company = j.get("company")
            # Never fabricate job identity. Skip any discovered record that lacks
            # a real title and company rather than substituting placeholder text.
            if not title or not company:
                continue

            job = Job(
                canonical_url=canonical_url,
                ats_requisition_id=j.get("ats_requisition_id") or j.get("req_id"),
                title=title,
                company=company,
                location=j.get("location"),
                description=j.get("description"),
                raw_data=j,
                source=j.get("source", "other"),
                source_url=canonical_url,
                is_duplicate=False,
            )
            db.add(job)
            db.flush()
            saved += 1

            # Create application record (discovered status)
            app = Application(
                campaign_id=campaign.id,
                job_id=job.id,
                candidate_id=candidate.id,
                status=ApplicationStatus.DISCOVERED,
                channel="platform",
                application_url=canonical_url,
            )
            db.add(app)
            db.flush()

            # Add to review queue
            rq = ReviewQueue(
                application_id=app.id,
                job_id=job.id,
                packet_ready=False,
                reviewed_by_user=False,
            )
            db.add(rq)

        db.commit()

        # Update campaign counters
        campaign.jobs_discovered = (campaign.jobs_discovered or 0) + saved
        campaign.jobs_unique = (campaign.jobs_unique or 0) + saved
        db.commit()

        # Audit event
        cand_id = candidate.id
        _audit(db, cand_id, "discovery_run", {
            "jobs_found": jobs_found,
            "companies_resolved": companies_resolved,
            "jobs_saved": saved,
            "campaign_id": str(campaign.id),
        })

    finally:
        db.close()

    return DiscoveryResponse(
        jobs_found=jobs_found,
        companies_resolved=companies_resolved,
        jobs=[],  # Jobs are saved to DB; use /api/jobs/ to list
    )


@router.post("/deduplicate", response_model=dict)
def run_deduplication():
    """Run deduplication on all discovered jobs."""
    from app.api.jobs import deduplicate_jobs
    return deduplicate_jobs()


@router.post("/discover-ats", response_model=Dict[str, Any])
def discover_ats(request: dict):
    """
    Resolve companies to scannable ATS boards using copied discover-ats.mjs.
    Input: { companies: [{name, slug?, workday?}] }
    """
    companies = request.get("companies", [])
    write = request.get("write", False)
    import tempfile
    import yaml
    with tempfile.NamedTemporaryFile(mode="w", suffix=".yml", delete=False) as f:
        yaml.dump({"companies": companies}, f)
        input_path = f.name
    args = ["--in", input_path]
    if write:
        args.append("--write")
    output = _run_node("discover-ats.mjs", args)
    os.unlink(input_path)
    return output


@router.get("/providers", response_model=List[str])
def list_providers():
    """List available discovery providers (ATS/job-board connectors)."""
    providers_dir = os.path.join(SUBSYSTEMS_DIR, "discovery", "providers")
    files = [f for f in os.listdir(providers_dir) if f.endswith(".mjs") and not f.startswith("_")]
    return sorted(files)


@router.get("/health")
def discovery_health():
    """Check that the copied discovery subsystem is present."""
    scan_exists = os.path.exists(os.path.join(SUBSYSTEMS_DIR, "discovery", "scan.mjs"))
    providers_dir = os.path.join(SUBSYSTEMS_DIR, "discovery", "providers")
    provider_count = len([f for f in os.listdir(providers_dir) if f.endswith(".mjs") and not f.startswith("_")]) if os.path.exists(providers_dir) else 0
    return {
        "subsystem": "discovery",
        "source": "career-ops (MIT)",
        "scan_mjs_present": scan_exists,
        "provider_count": provider_count,
    }
