"""
Matching API — wraps the intelligent matching subsystem
(match-star.mjs, prescore.mjs, role-matcher.mjs, etc.) via a thin Python adapter.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from uuid import UUID
import subprocess
import json
import os
from app.core.config import settings
from app.core.database import SessionLocal
from app.models import Job, MatchAssessment, AuditEvent, CandidateProfile
from app.schemas import MatchResponse, AuditEventCreate

router = APIRouter()

SUBSYSTEMS_DIR = settings.SUBSYSTEMS_DIR
NODE_BIN = settings.NODE_BIN


def _run_node(script: str, args: List[str], subdir: str = "matching") -> Dict[str, Any]:
    cmd = [NODE_BIN, script] + args
    cwd = os.path.join(SUBSYSTEMS_DIR, subdir)
    env = dict(os.environ)
    env["CAREER_OPS_ROOT"] = SUBSYSTEMS_DIR
    result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, env=env)
    if result.returncode != 0:
        raise HTTPException(status_code=500, detail=f"Matching script failed: {result.stderr}")
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return {"raw": result.stdout}


def _audit(db, candidate_id: UUID, event_type: str, event_data: Dict[str, Any], application_id=None):
    ev = AuditEvent(candidate_id=candidate_id, application_id=application_id, event_type=event_type, event_data=event_data)
    db.add(ev)
    db.commit()


@router.post("/score", response_model=MatchResponse)
def score_job(request: dict):
    """
    Score a job against a candidate profile using the copied matching subsystem.
    Input: { job_id, profile_id? }
    """
    db = SessionLocal()
    try:
        job_id = UUID(request["job_id"])
        profile_id = request.get("profile_id")
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        # Run copied prescore.mjs against the job description
        output = _run_node("prescore.mjs", ["--jd-text", job.description or "", "--profile-id", str(profile_id) if profile_id else ""])

        score = Decimal(str(output.get("score", 0)))
        score_band = output.get("score_band", "medium")
        rationale = output.get("rationale", "")
        hard_flags = output.get("hard_flags", [])

        # Persist match assessment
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

        # Audit event
        cand_id = profile_id or job_id
        _audit(db, cand_id, "match_scored", {"job_id": str(job_id), "score": str(score), "band": score_band})

        return MatchResponse(
            job_id=job_id,
            score=score,
            score_band=score_band,
            rationale=rationale,
            hard_flags=hard_flags,
        )
    finally:
        db.close()


@router.post("/match-star", response_model=Dict[str, Any])
def match_star(request: dict):
    """
    Run copied match-star.mjs — STAR story matching for behavioral questions.
    Input: { question, jd_file?, top? }
    """
    question = request.get("question", "")
    jd_file = request.get("jd_file")
    top = request.get("top", 1)
    args = [question]
    if jd_file:
        args.extend(["--jd", jd_file])
    args.extend(["--top", str(top)])
    output = _run_node("match-star.mjs", args)
    return output


@router.get("/health")
def matching_health():
    match_star_exists = os.path.exists(os.path.join(SUBSYSTEMS_DIR, "matching", "match-star.mjs"))
    prescore_exists = os.path.exists(os.path.join(SUBSYSTEMS_DIR, "matching", "prescore.mjs"))
    return {
        "subsystem": "matching",
        "source": "career-ops (MIT)",
        "match_star_mjs_present": match_star_exists,
        "prescore_mjs_present": prescore_exists,
    }
