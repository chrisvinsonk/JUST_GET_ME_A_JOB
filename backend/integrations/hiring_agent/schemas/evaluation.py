"""
Pydantic schemas for resume evaluation API.
"""

from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from uuid import UUID
from decimal import Decimal


# ── Evaluation Request/Response ──────────────────────────────────────

class EvaluationCreate(BaseModel):
    resume_artifact_id: UUID
    job_id: UUID
    role_name: Optional[str] = None
    model_name: Optional[str] = None


class EvaluationResponse(BaseModel):
    evaluation_id: UUID
    job_id: UUID
    resume_artifact_id: UUID
    candidate_id: UUID
    evaluation_engine: str
    engine_version: str
    role_name: str
    overall_score: Decimal
    max_score: Decimal
    ats_score: Decimal
    ats_max_score: Decimal
    status: str
    created_at: datetime
    completed_at: Optional[datetime] = None
    error_message: Optional[str] = None
    raw_result: Optional[Dict[str, Any]] = None
    categories: List[Dict[str, Any]] = []

    class Config:
        from_attributes = True


class EvaluationListResponse(BaseModel):
    evaluation_id: UUID
    job_id: UUID
    role_name: str
    overall_score: Decimal
    max_score: Decimal
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Category Score Schema ────────────────────────────────────────────

class EvaluationCategoryResponse(BaseModel):
    category_key: str
    category_label: str
    score: Decimal
    max_score: int
    evidence: str
    weight: Optional[Decimal] = None

    class Config:
        from_attributes = True


# ── Combined Report Schema ───────────────────────────────────────────

class HiringAgentEvaluationResponse(BaseModel):
    score: float
    max_score: float
    categories: List[Dict[str, Any]]
    bonus_points: int
    bonus_breakdown: str
    deductions_total: float
    deductions_reasons: str
    key_strengths: List[str]
    areas_for_improvement: List[str]


class ATSCompatibilityResponse(BaseModel):
    score: float
    max_score: float
    categories: Dict[str, float]
    critical_issues: List[str]
    warnings: List[str]
    missing_terms: List[str]
    explanation: str


class CombinedReportResponse(BaseModel):
    evaluation_id: UUID
    job_id: UUID
    resume_artifact_id: UUID
    candidate_id: UUID
    evaluation_engine: str
    engine_version: str
    role_name: str
    overall_score: Decimal
    max_score: Decimal
    ats_score: Decimal
    ats_max_score: Decimal
    status: str
    created_at: datetime
    hiring_agent_evaluation: HiringAgentEvaluationResponse
    ats_compatibility: ATSCompatibilityResponse
    eligibility_checks: Dict[str, Any]
    improvement_plan: List[Dict[str, Any]]

    class Config:
        from_attributes = True


# ── Improvement Recommendation Schema ────────────────────────────────

class ImprovementRecommendationResponse(BaseModel):
    id: UUID
    evaluation_id: UUID
    problem: str
    evidence_from_resume: str
    relevant_job_requirement: str
    suggested_change: str
    reason: str
    expected_impact: str
    needs_user_input: bool
    misrepresentation_risk: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class ImprovementGenerateRequest(BaseModel):
    evaluation_id: UUID
    accepted_recommendation_ids: List[UUID]


class ImprovementGenerateResponse(BaseModel):
    new_artifact_id: UUID
    version_number: int
    applied_recommendations: List[Dict[str, Any]]
    message: str


# ── Resume Version Schema ────────────────────────────────────────────

class ResumeVersionResponse(BaseModel):
    id: UUID
    version_number: int
    file_path: str
    checksum: Optional[str]
    file_type: str
    is_improved: bool
    created_at: datetime
    approved: bool

    class Config:
        from_attributes = True


class VersionComparisonResponse(BaseModel):
    version_a_id: UUID
    version_b_id: UUID
    score_a: Optional[Decimal]
    score_b: Optional[Decimal]
    score_delta: Optional[Decimal]
    ats_score_a: Optional[Decimal]
    ats_score_b: Optional[Decimal]
    category_deltas: Dict[str, Any]
    added_content: str
    removed_content: str
    rewritten_content: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Approval Schema ──────────────────────────────────────────────────

class ApproveVersionRequest(BaseModel):
    version_id: UUID


class ApproveVersionResponse(BaseModel):
    id: UUID
    version_number: int
    approved: bool
    approved_at: Optional[datetime]
    message: str


# ── ATS Analysis Request/Response ────────────────────────────────────

class ATSAnalysisRequest(BaseModel):
    resume_text: str
    job_description: str


class ATSAnalysisResponse(BaseModel):
    score: float
    max_score: float
    categories: Dict[str, float]
    critical_issues: List[str]
    warnings: List[str]
    missing_terms: List[str]
    explanation: str
