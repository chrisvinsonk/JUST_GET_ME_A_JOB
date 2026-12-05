"""
Evaluator service — orchestrates Hiring Agent evaluation pipeline.
"""

import logging
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from integrations.hiring_agent.adapters.resume_adapter import artifact_to_resume_text
from integrations.hiring_agent.adapters.job_adapter import job_to_description, select_role_for_job
from integrations.hiring_agent.adapters.evaluation_adapter import evaluation_to_schema
from integrations.hiring_agent.upstream.config import DEFAULT_MODEL
from integrations.hiring_agent.upstream.evaluator import ResumeEvaluator
from integrations.hiring_agent.upstream.models import build_evaluation_model
from integrations.hiring_agent.upstream.pdf import PDFHandler
from integrations.hiring_agent.upstream.roles import load_role
from integrations.hiring_agent.upstream.transform import transform_parsed_data
from app.core.database import SessionLocal
from app import models

logger = logging.getLogger(__name__)


class EvaluationStatus:
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class EvaluationService:
    """Service for running Hiring Agent resume evaluations."""

    def __init__(self, db: Session):
        self.db = db

    def evaluate_resume(self, resume_artifact_id: str, job_id: str,
                        role_name: Optional[str] = None,
                        model_name: str = DEFAULT_MODEL) -> Dict[str, Any]:
        """
        Run a full Hiring Agent evaluation on a resume artifact for a job.

        Args:
            resume_artifact_id: UUID of the ResumeArtifact to evaluate
            job_id: UUID of the Job to evaluate against
            role_name: Optional role name (defaults to auto-selected based on job)
            model_name: LLM model name to use for evaluation

        Returns:
            Dict with evaluation results and status
        """
        eval_record = models.ResumeEvaluation(
            id=uuid.uuid4(),
            resume_artifact_id=uuid.UUID(resume_artifact_id),
            job_id=uuid.UUID(job_id),
            candidate_id=uuid.UUID("8d1a9cf5-8023-41d0-9ef6-940dfeedad02"),
            evaluation_engine="hiring-agent",
            engine_version="e0ece80339bb97f16730e430025b7c41b0ba20af",
            role_name=role_name or "software_engineer",
            overall_score=Decimal("0"),
            max_score=Decimal("0"),
            ats_score=Decimal("0"),
            ats_max_score=Decimal("100"),
            status=EvaluationStatus.RUNNING,
            created_at=datetime.now(timezone.utc),
        )
        self.db.add(eval_record)
        self.db.commit()
        self.db.refresh(eval_record)

        try:
            job_uuid = uuid.UUID(job_id)
            artifact_uuid = uuid.UUID(resume_artifact_id)
            job = self.db.query(models.Job).filter(models.Job.id == job_uuid).first()
            if not job:
                raise ValueError(f"Job {job_id} not found")

            artifact = self.db.query(models.ResumeArtifact).filter(
                models.ResumeArtifact.id == artifact_uuid
            ).first()
            if not artifact:
                raise ValueError(f"Resume artifact {resume_artifact_id} not found")

            candidate = self.db.query(models.CandidateProfile).filter(
                models.CandidateProfile.id == artifact.candidate_id
            ).first()
            if candidate:
                eval_record.candidate_id = candidate.id
                self.db.commit()

            available_roles = ["software_engineer"]
            selected_role = role_name or select_role_for_job(job, available_roles)
            role = load_role(selected_role)
            eval_record.role_name = selected_role
            self.db.commit()

            evaluation_model = build_evaluation_model(role)

            json_resume = None
            resume_text_for_eval = None
            if artifact.file_path.lower().endswith(".pdf"):
                handler = PDFHandler()
                json_resume = handler.extract_json_from_pdf(artifact.file_path)
                if json_resume is not None:
                    from integrations.hiring_agent.upstream.transform import convert_json_resume_to_text
                    resume_text_for_eval = convert_json_resume_to_text(json_resume)
                if not resume_text_for_eval:
                    resume_text = artifact_to_resume_text(artifact.file_path)
                    resume_text_for_eval = resume_text
            else:
                resume_text = artifact_to_resume_text(artifact.file_path)
                if not resume_text:
                    raise ValueError(f"Could not extract text from resume artifact: {artifact.file_path}")
                resume_text_for_eval = resume_text

            evaluator = ResumeEvaluator(
                role=role,
                evaluation_model=evaluation_model,
                model_name=model_name,
            )

            if json_resume:
                from integrations.hiring_agent.upstream.transform import convert_json_resume_to_text
                resume_text_final = convert_json_resume_to_text(json_resume)
            else:
                resume_text_final = resume_text_for_eval or resume_text

            evaluation_result = evaluator.evaluate_resume(resume_text_final)

            schema_result = evaluation_to_schema(evaluation_result, role)

            eval_record.overall_score = Decimal(str(schema_result["overall_score"]))
            eval_record.max_score = Decimal(str(schema_result["max_score"]))
            eval_record.status = EvaluationStatus.COMPLETED
            eval_record.completed_at = datetime.now(timezone.utc)
            eval_record.raw_result = schema_result
            self.db.commit()
            self.db.refresh(eval_record)

            for cat in schema_result["categories"]:
                cat_record = models.ResumeEvaluationCategory(
                    evaluation_id=eval_record.id,
                    category_key=cat["category_key"],
                    category_label=cat["category_label"],
                    score=Decimal(str(cat["score"])),
                    max_score=cat["max_score"],
                    evidence=cat["evidence"],
                    weight=Decimal(str(cat.get("weight", cat["max_score"]))),
                )
                self.db.add(cat_record)

            self.db.commit()

            return {
                "evaluation_id": str(eval_record.id),
                "status": eval_record.status,
                "overall_score": str(eval_record.overall_score),
                "max_score": str(eval_record.max_score),
                "categories": schema_result["categories"],
                "bonus_points": schema_result["bonus_points"],
                "bonus_breakdown": schema_result["bonus_breakdown"],
                "deductions_total": str(schema_result["deductions_total"]),
                "deductions_reasons": schema_result["deductions_reasons"],
                "key_strengths": schema_result["key_strengths"],
                "areas_for_improvement": schema_result["areas_for_improvement"],
                "role_name": selected_role,
                "created_at": eval_record.created_at.isoformat(),
            }

        except Exception as e:
            logger.error(f"Evaluation failed: {str(e)}")
            eval_record.status = EvaluationStatus.FAILED
            eval_record.error_message = str(e)
            eval_record.completed_at = datetime.now(timezone.utc)
            self.db.commit()
            raise

    def get_evaluation(self, evaluation_id: str) -> Optional[Dict[str, Any]]:
        """Get an evaluation by ID."""
        record = self.db.query(models.ResumeEvaluation).filter(
            models.ResumeEvaluation.id == evaluation_id
        ).first()
        if not record:
            return None

        categories = self.db.query(models.ResumeEvaluationCategory).filter(
            models.ResumeEvaluationCategory.evaluation_id == record.id
        ).all()

        return {
            "evaluation_id": str(record.id),
            "job_id": str(record.job_id),
            "resume_artifact_id": str(record.resume_artifact_id),
            "candidate_id": str(record.candidate_id),
            "evaluation_engine": record.evaluation_engine,
            "engine_version": record.engine_version,
            "role_name": record.role_name,
            "overall_score": str(record.overall_score),
            "max_score": str(record.max_score),
            "ats_score": str(record.ats_score),
            "ats_max_score": str(record.ats_max_score),
            "status": record.status,
            "created_at": record.created_at.isoformat() if record.created_at else None,
            "completed_at": record.completed_at.isoformat() if record.completed_at else None,
            "error_message": record.error_message,
            "raw_result": record.raw_result,
            "categories": [
                {
                    "category_key": c.category_key,
                    "category_label": c.category_label,
                    "score": str(c.score),
                    "max_score": c.max_score,
                    "evidence": c.evidence,
                    "weight": str(c.weight) if c.weight else None,
                }
                for c in categories
            ],
        }

    def list_evaluations(self, job_id: Optional[str] = None,
                         resume_artifact_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """List evaluations, optionally filtered by job or resume artifact."""
        query = self.db.query(models.ResumeEvaluation)
        if job_id:
            query = query.filter(models.ResumeEvaluation.job_id == job_id)
        if resume_artifact_id:
            query = query.filter(models.ResumeEvaluation.resume_artifact_id == resume_artifact_id)

        records = query.all()
        return [
            {
                "evaluation_id": str(r.id),
                "job_id": str(r.job_id),
                "role_name": r.role_name,
                "overall_score": str(r.overall_score),
                "max_score": str(r.max_score),
                "status": r.status,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in records
        ]

