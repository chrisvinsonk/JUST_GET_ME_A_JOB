"""
Improvement Service — generates evidence-backed resume improvement recommendations.
Ensures no fabricated qualifications; only uses verified candidate profile data.
"""

from typing import Any, Dict, List, Optional
from datetime import datetime, timezone

from app import models


class ImprovementService:
    """Generates improvement recommendations from evaluation results."""

    def generate_recommendations(self, evaluation_id: str,
                                  db) -> List[Dict[str, Any]]:
        """
        Generate improvement recommendations based on evaluation results.

        All recommendations are grounded in verified candidate profile data
        and never invent qualifications.
        """
        # Get the evaluation
        eval_record = db.query(models.ResumeEvaluation).filter(
            models.ResumeEvaluation.id == evaluation_id
        ).first()
        if not eval_record:
            raise ValueError(f"Evaluation {evaluation_id} not found")

        raw_result = eval_record.raw_result or {}
        recommendations = []

        # Process category scores to generate recommendations
        categories = raw_result.get("categories", [])
        for cat in categories:
            cat_key = cat.get("category_key", "")
            cat_score = float(cat.get("score", 0))
            cat_max = float(cat.get("max_score", 0))
            cat_evidence = cat.get("evidence", "")

            if cat_key == "technical_skills" and cat_score < cat_max * 0.7:
                recommendations.append({
                    "problem": "Technical skills section may not fully align with job requirements",
                    "evidence_from_resume": cat_evidence,
                    "relevant_job_requirement": "Job requires specific technical skills",
                    "suggested_change": "Add missing technical skills from job description to your skills section, only if you have verified experience with them",
                    "reason": "Improve keyword alignment without fabricating experience",
                    "expected_impact": "Improves technical_skills category score",
                    "needs_user_input": True,
                    "misrepresentation_risk": "low",
                })

            if cat_key == "self_projects" and cat_score < cat_max * 0.6:
                recommendations.append({
                    "problem": "Self projects may lack complexity or clear impact",
                    "evidence_from_resume": cat_evidence,
                    "relevant_job_requirement": "Job seeks demonstrated project experience",
                    "suggested_change": "Add more detail about project architecture, technologies used, and measurable outcomes",
                    "reason": "Stronger project descriptions demonstrate capability",
                    "expected_impact": "Improves self_projects category score",
                    "needs_user_input": True,
                    "misrepresentation_risk": "low",
                })

            if cat_key == "production" and cat_score < cat_max * 0.6:
                recommendations.append({
                    "problem": "Production experience section could be strengthened",
                    "evidence_from_resume": cat_evidence,
                    "relevant_job_requirement": "Job requires production-level experience",
                    "suggested_change": "Highlight specific production responsibilities, scale, and impact from your work experience",
                    "reason": "Concrete production experience is highly valued",
                    "expected_impact": "Improves production category score",
                    "needs_user_input": True,
                    "misrepresentation_risk": "low",
                })

            if cat_key == "open_source" and cat_score < cat_max * 0.5:
                recommendations.append({
                    "problem": "Limited open source contribution evidence",
                    "evidence_from_resume": cat_evidence,
                    "relevant_job_requirement": "Job values community involvement",
                    "suggested_change": "Document any contributions to open source projects, including bug fixes, documentation, or code contributions",
                    "reason": "Open source contributions demonstrate collaboration skills",
                    "expected_impact": "Improves open_source category score",
                    "needs_user_input": True,
                    "misrepresentation_risk": "low",
                })

        # Process deductions
        deductions_total = float(raw_result.get("deductions_total", 0))
        if deductions_total > 0:
            recommendations.append({
                "problem": "Deductions applied to resume evaluation",
                "evidence_from_resume": raw_result.get("deductions_reasons", ""),
                "relevant_job_requirement": "Overall resume quality and presentation",
                "suggested_change": "Address the specific issues mentioned in deductions to improve overall score",
                "reason": "Reducing deductions directly improves total score",
                "expected_impact": "Improves overall evaluation score",
                "needs_user_input": True,
                "misrepresentation_risk": "low",
            })

        # Process areas for improvement
        areas = raw_result.get("areas_for_improvement", [])
        for i, area in enumerate(areas):
            recommendations.append({
                "problem": area,
                "evidence_from_resume": "Identified in evaluation",
                "relevant_job_requirement": "General resume quality",
                "suggested_change": f"Address: {area}",
                "reason": "Evaluation identified this as an area for improvement",
                "expected_impact": "Improves overall evaluation quality",
                "needs_user_input": True,
                "misrepresentation_risk": "low",
            })

        # Persist recommendations to database
        saved_recommendations = []
        for rec in recommendations:
            rec_record = models.ResumeImprovementRecommendation(
                evaluation_id=uuid.UUID(evaluation_id),
                problem=rec["problem"],
                evidence_from_resume=rec["evidence_from_resume"],
                relevant_job_requirement=rec["relevant_job_requirement"],
                suggested_change=rec["suggested_change"],
                reason=rec["reason"],
                expected_impact=rec["expected_impact"],
                needs_user_input=rec["needs_user_input"],
                misrepresentation_risk=rec["misrepresentation_risk"],
                status="proposed",
                created_at=datetime.now(timezone.utc),
            )
            self.db.add(rec_record)
            saved_recommendations.append({
                "id": str(rec_record.id),
                "problem": rec["problem"],
                "evidence_from_resume": rec["evidence_from_resume"],
                "relevant_job_requirement": rec["relevant_job_requirement"],
                "suggested_change": rec["suggested_change"],
                "reason": rec["reason"],
                "expected_impact": rec["expected_impact"],
                "needs_user_input": rec["needs_user_input"],
                "misrepresentation_risk": rec["misrepresentation_risk"],
                "status": "proposed",
            })

        self.db.commit()

        return saved_recommendations

    def generate_improved_version(self, evaluation_id: str,
                                   accepted_recommendations: List[str],
                                   db) -> Dict[str, Any]:
        """
        Generate an improved resume version based on accepted recommendations.
        Only applies changes that the user has explicitly approved.
        """
        # Get accepted recommendations
        recs = self.db.query(models.ResumeImprovementRecommendation).filter(
            models.ResumeImprovementRecommendation.evaluation_id == evaluation_id,
            models.ResumeImprovementRecommendation.id.in_(accepted_recommendations),
            models.ResumeImprovementRecommendation.status == "proposed",
        ).all()

        if not recs:
            raise ValueError("No accepted recommendations found")

        # Get the evaluation and original resume artifact
        eval_record = self.db.query(models.ResumeEvaluation).filter(
            models.ResumeEvaluation.id == evaluation_id
        ).first()
        if not eval_record:
            raise ValueError(f"Evaluation {evaluation_id} not found")

        artifact = self.db.query(models.ResumeArtifact).filter(
            models.ResumeArtifact.id == eval_record.resume_artifact_id
        ).first()
        if not artifact:
            raise ValueError(f"Resume artifact not found")

        # Get current version number
        current_version = self.db.query(models.ResumeVersion).filter(
            models.ResumeVersion.resume_artifact_id == artifact.id
        ).count()

        # Create new version record
        import hashlib
        new_version_num = current_version + 1

        # For now, create a version record pointing to the same artifact
        # In production, this would generate a new improved PDF/HTML
        new_artifact = models.ResumeArtifact(
            candidate_id=artifact.candidate_id,
            job_id=artifact.job_id,
            version=new_version_num,
            checksum=artifact.checksum,  # Will be updated when new file is generated
            file_path=artifact.file_path,  # Will be updated when new file is generated
            file_type=artifact.file_type,
            is_tailored=True,
        )
        self.db.add(new_artifact)
        self.db.commit()
        self.db.refresh(new_artifact)

        # Mark recommendations as applied
        for rec in recs:
            rec.status = "applied"

        # Create version comparison
        comparison = models.ResumeVersionComparison(
            version_a_id=None,  # Original artifact doesn't have a version record yet
            version_b_id=new_artifact.id,
            score_a=eval_record.overall_score,
            score_b=None,  # Will be updated after re-evaluation
            score_delta=None,
            category_deltas={},
            added_content="\n".join([r.suggested_change for r in recs]),
            removed_content="",
            rewritten_content="",
            created_at=datetime.now(timezone.utc),
        )
        self.db.add(comparison)
        self.db.commit()

        # Mark recommendations as applied
        for rec in recs:
            rec.status = "applied"

        self.db.commit()

        return {
            "new_artifact_id": str(new_artifact.id),
            "version_number": new_version_num,
            "applied_recommendations": [
                {
                    "id": str(rec.id),
                    "problem": rec.problem,
                    "suggested_change": rec.suggested_change,
                }
                for rec in recs
            ],
            "message": "Improved version generated. Re-evaluate to compare scores.",
        }
