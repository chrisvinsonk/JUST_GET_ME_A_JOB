"""
Evaluation adapter — translates between Hiring Agent evaluation results
and just-get-me-a-job canonical schemas.
"""

from typing import Dict, Any, List, Optional
from uuid import UUID


def evaluation_to_schema(evaluation_data, role) -> Dict[str, Any]:
    """
    Convert Hiring Agent EvaluationData to our canonical evaluation schema.
    Preserves all evidence, scores, bonuses, and deductions.
    """
    result = {
        "overall_score": 0.0,
        "max_score": 0.0,
        "categories": [],
        "bonus_points": 0,
        "bonus_breakdown": "",
        "deductions_total": 0,
        "deductions_reasons": "",
        "key_strengths": [],
        "areas_for_improvement": [],
    }

    # Process category scores
    if hasattr(evaluation_data, "scores") and evaluation_data.scores:
        scores = evaluation_data.scores
        total_score = 0
        total_max = 0

        for category in role.categories:
            cat = getattr(scores, category.key, None)
            if cat is None:
                continue

            score = min(cat.score, cat.max)
            total_score += score
            total_max += cat.max

            result["categories"].append({
                "category_key": category.key,
                "category_label": category.label,
                "score": score,
                "max_score": cat.max,
                "evidence": cat.evidence,
                "weight": cat.max,
            })

        result["overall_score"] = total_score
        result["max_score"] = total_max

    # Process bonus points
    if hasattr(evaluation_data, "bonus_points") and evaluation_data.bonus_points:
        result["bonus_points"] = evaluation_data.bonus_points.total
        result["bonus_breakdown"] = evaluation_data.bonus_points.breakdown

    # Process deductions
    if hasattr(evaluation_data, "deductions") and evaluation_data.deductions:
        result["deductions_total"] = evaluation_data.deductions.total
        result["deductions_reasons"] = evaluation_data.deductions.reasons

    # Process key strengths
    if hasattr(evaluation_data, "key_strengths") and evaluation_data.key_strengths:
        result["key_strengths"] = evaluation_data.key_strengths

    # Process areas for improvement
    if hasattr(evaluation_data, "areas_for_improvement") and evaluation_data.areas_for_improvement:
        result["areas_for_improvement"] = evaluation_data.areas_for_improvement

    return result


def ats_to_schema(ats_result: Dict[str, Any]) -> Dict[str, Any]:
    """
    Convert ATS compatibility analysis result to canonical schema.
    """
    return {
        "score": ats_result.get("score", 0),
        "max_score": ats_result.get("max_score", 100),
        "categories": ats_result.get("categories", {}),
        "critical_issues": ats_result.get("critical_issues", []),
        "warnings": ats_result.get("warnings", []),
        "missing_terms": ats_result.get("missing_terms", []),
        "explanation": ats_result.get("explanation", ""),
    }
