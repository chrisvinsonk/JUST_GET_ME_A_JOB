"""
Report Service — generates combined evaluation reports and manages
resume versioning and approval workflow.
"""

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app import models


class ReportService:
    """Service for managing evaluation reports and resume versions."""

    def get_combined_report(self, evaluation_id: str, db) -> Dict[str, Any]:
        """
        Generate a combined evaluation report including Hiring Agent scores
        and ATS compatibility analysis.
        """
        eval_record = db.query(models.ResumeEvaluation).filter(
            models.ResumeEvaluation.id == evaluation_id
        ).first()
        if not eval_record:
            raise ValueError(f"Evaluation {evaluation_id} not found")

        raw_result = eval_record.raw_result or {}
        categories = db.query(models.ResumeEvaluationCategory).filter(
            models.ResumeEvaluationCategory.evaluation_id == eval_record.id
        ).all()

        # Get associated job for context
        job = db.query(models.Job).filter(models.Job.id == eval_record.job_id).first()

        report = {
            "evaluation_id": str(eval_record.id),
            "job_id": str(eval_record.job_id),
            "job_title": job.title if job else None,
            "job_company": job.company if job else None,
            "candidate_id": str(eval_record.candidate_id),
            "resume_artifact_id": str(eval_record.resume_artifact_id),
            "evaluation_engine": eval_record.evaluation_engine,
            "engine_version": eval_record.engine_version,
            "role_name": eval_record.role_name,
            "overall_score": str(eval_record.overall_score),
            "max_score": str(eval_record.max_score),
            "ats_score": str(eval_record.ats_score),
            "ats_max_score": str(eval_record.ats_max_score),
            "status": eval_record.status,
            "created_at": eval_record.created_at.isoformat() if eval_record.created_at else None,
            "completed_at": eval_record.completed_at.isoformat() if eval_record.completed_at else None,
            "hiring_agent_evaluation": {
                "score": float(eval_record.overall_score),
                "max_score": float(eval_record.max_score),
                "categories": [
                    {
                        "category_key": c.category_key,
                        "category_label": c.category_label,
                        "score": float(c.score),
                        "max_score": c.max_score,
                        "evidence": c.evidence,
                        "weight": float(c.weight) if c.weight else c.max_score,
                    }
                    for c in categories
                ],
                "bonus_points": raw_result.get("bonus_points", 0),
                "bonus_breakdown": raw_result.get("bonus_breakdown", ""),
                "deductions_total": float(raw_result.get("deductions_total", 0)),
                "deductions_reasons": raw_result.get("deductions_reasons", ""),
                "key_strengths": raw_result.get("key_strengths", []),
                "areas_for_improvement": raw_result.get("areas_for_improvement", []),
            },
            "ats_compatibility": {
                "score": float(eval_record.ats_score),
                "max_score": float(eval_record.ats_max_score),
                "categories": raw_result.get("ats_categories", {}),
                "critical_issues": raw_result.get("ats_critical_issues", []),
                "warnings": raw_result.get("ats_warnings", []),
                "missing_terms": raw_result.get("ats_missing_terms", []),
                "explanation": raw_result.get("ats_explanation", ""),
            },
            "eligibility_checks": {
                "mandatory_requirements_met": True,
                "unresolved_issues": raw_result.get("ats_critical_issues", []),
            },
            "improvement_plan": [
                {
                    "id": str(rec.id),
                    "problem": rec.problem,
                    "suggested_change": rec.suggested_change,
                    "expected_impact": rec.expected_impact,
                    "needs_user_input": rec.needs_user_input,
                    "misrepresentation_risk": rec.misrepresentation_risk,
                    "status": rec.status,
                }
                for rec in eval_record.improvement_recommendations
            ],
            "created_at": eval_record.created_at.isoformat() if eval_record.created_at else None,
        }

        return report

    def get_evaluation_versions(self, resume_artifact_id: str, db) -> List[Dict[str, Any]]:
        """Get all versions of a resume artifact."""
        versions = db.query(models.ResumeVersion).filter(
            models.ResumeVersion.resume_artifact_id == resume_artifact_id
        ).all()

        return [
            {
                "id": str(v.id),
                "version_number": v.version_number,
                "file_path": v.file_path,
                "checksum": v.checksum,
                "file_type": v.file_type,
                "is_improved": v.is_improved,
                "created_at": v.created_at.isoformat() if v.created_at else None,
                "approved": v.approved_by_user,
            }
            for v in versions
        ]

    def get_version_comparison(self, version_a_id: str, version_b_id: str, db) -> Dict[str, Any]:
        """Compare two resume versions."""
        comparison = db.query(models.ResumeVersionComparison).filter(
            models.ResumeVersionComparison.version_a_id == version_a_id,
            models.ResumeVersionComparison.version_b_id == version_b_id,
        ).first()

        if not comparison:
            # Try reverse order
            comparison = db.query(models.ResumeVersionComparison).filter(
                models.ResumeVersionComparison.version_a_id == version_b_id,
                models.ResumeVersionComparison.version_b_id == version_a_id,
            ).first()

        if not comparison:
            raise ValueError("Version comparison not found")

        return {
            "version_a_id": str(comparison.version_a_id),
            "version_b_id": str(comparison.version_b_id),
            "score_a": str(comparison.score_a) if comparison.score_a else None,
            "score_b": str(comparison.score_b) if comparison.score_b else None,
            "score_delta": str(comparison.score_delta) if comparison.score_delta else None,
            "ats_score_a": str(comparison.ats_score_a) if comparison.ats_score_a else None,
            "ats_score_b": str(comparison.ats_score_b) if comparison.ats_score_b else None,
            "category_deltas": comparison.category_deltas or {},
            "added_content": comparison.added_content,
            "removed_content": comparison.removed_content,
            "rewritten_content": comparison.rewritten_content,
            "created_at": comparison.created_at.isoformat() if comparison.created_at else None,
        }

    def approve_version(self, version_id: str, db) -> Dict[str, Any]:
        """Approve a resume version for application submission."""
        version = db.query(models.ResumeVersion).filter(
            models.ResumeVersion.id == version_id
        ).first()
        if not version:
            raise ValueError(f"Version {version_id} not found")

        version.approved_by_user = True
        version.approved_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(version)

        return {
            "id": str(version.id),
            "version_number": version.version_number,
            "approved": version.approved_by_user,
            "approved_at": version.approved_at.isoformat() if version.approved_at else None,
            "message": "Resume version approved and ready for application submission",
        }
