"""
Evaluation API — wraps the Hiring Agent resume evaluation subsystem.
Provides endpoints for evaluating resumes, viewing reports, generating
improvements, and managing resume versions.
"""

from fastapi import APIRouter, HTTPException, BackgroundTasks
from typing import List, Optional, Dict, Any
from uuid import UUID
import sys
import os
from app.core.database import SessionLocal
from app import models

# Add hiring_agent upstream to Python path for models module resolution
_hiring_agent_upstream = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "integrations", "hiring_agent", "upstream",
)
if _hiring_agent_upstream not in sys.path:
    sys.path.insert(0, _hiring_agent_upstream)

from integrations.hiring_agent.schemas.evaluation import (
    EvaluationResponse, EvaluationCreate,
)

router = APIRouter()


@router.post("/", response_model=EvaluationResponse)
def evaluate_resume(request: EvaluationCreate, background_tasks: BackgroundTasks):
    """
    Run a Hiring Agent evaluation on a resume artifact for a job.
    """
    from integrations.hiring_agent.service.evaluator_service import EvaluationService

    db = SessionLocal()
    try:
        service = EvaluationService(db)
        result = service.evaluate_resume(
            resume_artifact_id=str(request.resume_artifact_id),
            job_id=str(request.job_id),
            role_name=request.role_name,
        )
        return result
    finally:
        db.close()


@router.get("/", response_model=List[EvaluationResponse])
def list_evaluations(job_id: Optional[UUID] = None,
                     resume_artifact_id: Optional[UUID] = None):
    """List evaluations, optionally filtered by job or resume artifact."""
    from integrations.hiring_agent.service.evaluator_service import EvaluationService

    db = SessionLocal()
    try:
        service = EvaluationService(db)
        return service.list_evaluations(
            job_id=str(job_id) if job_id else None,
            resume_artifact_id=str(resume_artifact_id) if resume_artifact_id else None,
        )
    finally:
        db.close()


@router.get("/{evaluation_id}", response_model=EvaluationResponse)
def get_evaluation(evaluation_id: UUID):
    """Get an evaluation by ID."""
    from integrations.hiring_agent.service.evaluator_service import EvaluationService

    db = SessionLocal()
    try:
        service = EvaluationService(db)
        result = service.get_evaluation(str(evaluation_id))
        if not result:
            raise HTTPException(status_code=404, detail="Evaluation not found")
        return result
    finally:
        db.close()


@router.get("/{evaluation_id}/report")
def get_combined_report(evaluation_id: UUID):
    """Get a combined evaluation report including Hiring Agent and ATS scores."""
    from integrations.hiring_agent.service.report_service import ReportService

    db = SessionLocal()
    try:
        service = ReportService(db)
        return service.get_combined_report(str(evaluation_id))
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        db.close()


@router.post("/{evaluation_id}/improvements")
def generate_improvements(evaluation_id: UUID,
                          request: Dict[str, Any]):
    """Generate improvement recommendations based on evaluation results."""
    from integrations.hiring_agent.service.improvement_service import ImprovementService

    db = SessionLocal()
    try:
        service = ImprovementService(db)
        accepted_ids = request.get("accepted_recommendation_ids", [])
        return service.generate_recommendations(str(evaluation_id), db)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        db.close()


@router.post("/{evaluation_id}/generate-version")
def generate_improved_version(evaluation_id: UUID,
                              request: Dict[str, Any]):
    """Generate an improved resume version based on accepted recommendations."""
    from integrations.hiring_agent.service.improvement_service import ImprovementService

    db = SessionLocal()
    try:
        service = ImprovementService(db)
        accepted_ids = request.get("accepted_recommendation_ids", [])
        return service.generate_improved_version(str(evaluation_id), accepted_ids, db)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        db.close()


@router.get("/resumes/{resume_artifact_id}/versions")
def list_resume_versions(resume_artifact_id: UUID):
    """List all versions of a resume artifact."""
    from integrations.hiring_agent.service.report_service import ReportService

    db = SessionLocal()
    try:
        service = ReportService(db)
        return service.get_evaluation_versions(str(resume_artifact_id), db)
    finally:
        db.close()


@router.get("/versions/{version_a_id}/compare/{version_b_id}")
def compare_versions(version_a_id: UUID, version_b_id: UUID):
    """Compare two resume versions."""
    from integrations.hiring_agent.service.report_service import ReportService

    db = SessionLocal()
    try:
        service = ReportService(db)
        return service.get_version_comparison(str(version_a_id), str(version_b_id), db)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        db.close()


@router.post("/versions/{version_id}/approve")
def approve_version(version_id: UUID):
    """Approve a resume version for application submission."""
    from integrations.hiring_agent.service.report_service import ReportService

    db = SessionLocal()
    try:
        service = ReportService(db)
        return service.approve_version(str(version_id), db)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        db.close()


@router.post("/ats/analyze")
def analyze_ats(request: Dict[str, Any]):
    """Run ATS compatibility analysis on resume text against job description."""
    from integrations.hiring_agent.service.ats_compatibility_service import ATSCompatibilityService

    resume_text = request.get("resume_text", "")
    job_description = request.get("job_description", "")

    if not resume_text or not job_description:
        raise HTTPException(status_code=400, detail="resume_text and job_description are required")

    service = ATSCompatibilityService()
    return service.analyze(resume_text, job_description, "", "")
