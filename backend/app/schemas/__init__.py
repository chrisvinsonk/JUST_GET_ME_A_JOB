"""
Pydantic schemas — API request/response contracts for just get me a job.
"""

from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime
from uuid import UUID
from decimal import Decimal


# ── Candidate Profile ──────────────────────────────────────────────

class CandidateProfileBase(BaseModel):
    full_name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    work_authorization: Optional[str] = None
    summary: Optional[str] = None


class CandidateProfileCreate(CandidateProfileBase):
    pass


class CandidateProfileUpdate(CandidateProfileBase):
    full_name: Optional[str] = None


class CandidateProfileResponse(CandidateProfileBase):
    id: UUID
    cv_path: Optional[str] = None
    cv_facts: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Job ────────────────────────────────────────────────────────────

class JobBase(BaseModel):
    canonical_url: str
    ats_requisition_id: Optional[str] = None
    title: str
    company: str
    location: Optional[str] = None
    work_mode: Optional[str] = None
    seniority: Optional[str] = None
    description: Optional[str] = None
    source: str = "other"
    source_url: Optional[str] = None


class JobCreate(JobBase):
    pass


class JobResponse(BaseModel):
    id: UUID
    legacy_id: Optional[str] = None
    canonical_url: str
    ats_requisition_id: Optional[str] = None
    title: str
    company: str
    location: Optional[str] = None
    work_mode: Optional[str] = None
    seniority: Optional[str] = None
    description: Optional[str] = None
    source: Any = "other"
    source_url: Optional[str] = None
    is_duplicate: bool = False
    duplicate_of: Optional[UUID] = None
    discovered_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Match Assessment ───────────────────────────────────────────────

class MatchAssessmentBase(BaseModel):
    score: Decimal = Field(ge=0, le=100)
    score_band: Optional[str] = None
    rationale: Optional[str] = None
    hard_flags: Optional[List[str]] = None


class MatchAssessmentCreate(MatchAssessmentBase):
    job_id: UUID


class MatchAssessmentResponse(MatchAssessmentBase):
    id: UUID
    job_id: UUID
    created_at: datetime

    class Config:
        from_attributes = True


# ── Campaign ───────────────────────────────────────────────────────

class CampaignBase(BaseModel):
    name: str
    daily_target: int = Field(default=50, gt=0)  # configurable, not hard-coded
    filters: Optional[Dict[str, Any]] = None
    time_window: Optional[str] = None


class CampaignCreate(CampaignBase):
    pass


class CampaignUpdate(BaseModel):
    name: Optional[str] = None
    daily_target: Optional[int] = Field(default=None, gt=0)
    filters: Optional[Dict[str, Any]] = None
    time_window: Optional[str] = None
    status: Optional[str] = None


class CampaignResponse(CampaignBase):
    id: UUID
    candidate_id: UUID
    status: str = "draft"
    jobs_discovered: int = 0
    jobs_unique: int = 0
    jobs_scored: int = 0
    packets_prepared: int = 0
    awaiting_review: int = 0
    platform_submitted: int = 0
    email_submitted: int = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Application ────────────────────────────────────────────────────

class ApplicationBase(BaseModel):
    campaign_id: UUID
    job_id: UUID
    channel: str  # platform, email
    application_url: Optional[str] = None


class ApplicationCreate(ApplicationBase):
    pass


class ApplicationResponse(ApplicationBase):
    id: UUID
    legacy_id: Optional[str] = None
    candidate_id: UUID
    status: str
    applied_at: Optional[datetime] = None
    confirmed_by_user: bool = False
    confirmation_notes: Optional[str] = None
    match_score: Optional[Decimal] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ApplicationConfirm(BaseModel):
    confirmed: bool = True
    notes: Optional[str] = None


# ── Resume Artifact ────────────────────────────────────────────────

class ResumeArtifactBase(BaseModel):
    job_id: Optional[UUID] = None
    version: int = 1
    file_path: str
    file_type: str  # pdf, html, tex
    is_tailored: bool = False


class ResumeArtifactResponse(ResumeArtifactBase):
    id: UUID
    candidate_id: UUID
    checksum: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ── Contact ────────────────────────────────────────────────────────

class ContactBase(BaseModel):
    name: str
    email: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    source_provenance: Optional[str] = None
    contact_type: Optional[str] = None


class ContactCreate(ContactBase):
    application_id: Optional[UUID] = None


class ContactResponse(ContactBase):
    id: UUID
    candidate_id: UUID
    application_id: Optional[UUID] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ── Audit Event ────────────────────────────────────────────────────

class AuditEventBase(BaseModel):
    event_type: str
    event_data: Optional[Dict[str, Any]] = None


class AuditEventCreate(AuditEventBase):
    application_id: Optional[UUID] = None


class AuditEventResponse(AuditEventBase):
    id: UUID
    candidate_id: UUID
    application_id: Optional[UUID] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ── Follow-Up ──────────────────────────────────────────────────────

class FollowUpBase(BaseModel):
    scheduled_date: datetime
    draft_body: Optional[str] = None


class FollowUpCreate(FollowUpBase):
    application_id: UUID


class FollowUpResponse(FollowUpBase):
    id: UUID
    application_id: UUID
    status: str = "draft"
    sent_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ── Organization Nudge ─────────────────────────────────────────────

class NudgeBase(BaseModel):
    message: str
    contact_id: Optional[UUID] = None


class NudgeCreate(NudgeBase):
    application_id: UUID


class NudgeResponse(NudgeBase):
    id: UUID
    application_id: UUID
    status: str = "draft"
    sent_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ── Email Draft ────────────────────────────────────────────────────

class EmailDraftBase(BaseModel):
    recipient: str  # explicit recipient only — never guessed
    subject: str
    body: str
    provider: Optional[str] = None  # gmail, local_draft, etc.


class EmailDraftCreate(EmailDraftBase):
    application_id: UUID


class EmailDraftResponse(EmailDraftBase):
    id: UUID
    application_id: UUID
    resume_artifact_id: Optional[UUID] = None
    status: str = "draft"
    sent_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ── Discovery (job discovery request/response) ─────────────────────

class DiscoveryRequest(BaseModel):
    companies: Optional[List[Dict[str, Any]]] = None
    dry_run: bool = False
    since_days: Optional[int] = None


class DiscoveryResponse(BaseModel):
    jobs_found: int
    companies_resolved: int
    jobs: List[JobResponse]


# ── Matching Request/Response ──────────────────────────────────────

class MatchRequest(BaseModel):
    job_id: UUID
    profile_id: Optional[UUID] = None


class MatchResponse(BaseModel):
    job_id: UUID
    score: Decimal
    score_band: str
    rationale: str
    hard_flags: List[str] = []


# ── Resume Generation Request/Response ─────────────────────────────

class ResumeGenerateRequest(BaseModel):
    job_id: UUID
    format: str = "pdf"  # pdf, html, tex
    strict_fact_check: bool = False


class ResumeGenerateResponse(BaseModel):
    artifact_id: UUID
    file_path: str
    checksum: str
    format: str


# ── Settings ───────────────────────────────────────────────────────

class SettingsBase(BaseModel):
    daily_target: int = Field(default=50, gt=0)
    followup_default_days: int = Field(default=5, gt=0)
    email_integration_enabled: bool = False
    oauth_provider: Optional[str] = None


class SettingsResponse(SettingsBase):
    id: UUID
    candidate_id: UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Automated Pipeline ─────────────────────────────────────────────

class PipelineRunCreate(BaseModel):
    roles: Optional[List[str]] = None
    locations: Optional[List[str]] = None
    work_mode: Optional[str] = None
    seniority: Optional[str] = None
    min_target: int = Field(default=10, gt=0)
    score_threshold: Optional[float] = Field(default=None, ge=0, le=100)
    auto_apply: bool = False


class PipelineRunResponse(BaseModel):
    id: UUID
    candidate_id: UUID
    campaign_id: Optional[UUID] = None
    roles: Optional[List[str]] = None
    locations: Optional[List[str]] = None
    work_mode: Optional[str] = None
    seniority: Optional[str] = None
    min_target: int
    score_threshold: Optional[float] = None
    auto_apply: bool
    status: str
    progress_pct: int
    jobs_discovered: int
    jobs_scored: int
    jobs_tailored: int
    jobs_applied: int
    results: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PipelineJobResult(BaseModel):
    job_id: UUID
    title: str
    company: str
    location: Optional[str] = None
    score: Optional[float] = None
    score_band: Optional[str] = None
    tailored: bool = False
    artifact_id: Optional[UUID] = None
    applied: bool = False
    application_id: Optional[UUID] = None
    application_url: Optional[str] = None
    error: Optional[str] = None


class PipelineRunSummary(BaseModel):
    run_id: UUID
    status: str
    progress_pct: int
    jobs_discovered: int
    jobs_scored: int
    jobs_tailored: int
    jobs_applied: int
    min_target: int


# ── Dashboard Metrics ──────────────────────────────────────────────

class DashboardMetrics(BaseModel):
    target: int
    jobs_discovered: int
    unique_jobs: int
    scored_jobs: int
    prepared_packets: int
    awaiting_review: int
    platform_confirmed: int
    email_confirmed: int
    replies: int
    interviews: int
    follow_ups: int
