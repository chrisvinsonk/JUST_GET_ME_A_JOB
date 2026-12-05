"""
SQLAlchemy domain models — canonical schema for just get me a job.

All models preserve legacy IDs/timestamps/provenance where migrated
data is imported. New fields use the canonical schema.
"""

import uuid
from datetime import datetime
from sqlalchemy import (
    Column, String, Text, Integer, DateTime, Boolean, ForeignKey,
    Enum, Numeric, Index, UniqueConstraint, JSON, TypeDecorator, CHAR
)
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from app.core.database import Base
import enum


class GUID(TypeDecorator):
    """Platform-independent GUID type.

    Uses PostgreSQL's native UUID type when available, otherwise stores
    as CHAR(32) hex string (without dashes) on SQLite.  Works seamlessly
    with both backends for local development and production.
    """
    impl = CHAR
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(PG_UUID())
        return dialect.type_descriptor(CHAR(32))

    def process_bind_param(self, value, dialect):
        if value is None:
            return value
        if not isinstance(value, uuid.UUID):
            value = uuid.UUID(str(value))
        if dialect.name == "postgresql":
            return str(value)
        return str(value).replace("-", "")

    def process_result_value(self, value, dialect):
        if value is None:
            return value
        if not isinstance(value, uuid.UUID):
            value = uuid.UUID(str(value))
        return value


class CandidateProfile(Base):
    __tablename__ = "candidate_profiles"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True)
    location = Column(String(255), nullable=True)
    work_authorization = Column(String(100), nullable=True)  # verified fact only
    summary = Column(Text, nullable=True)
    cv_path = Column(String(500), nullable=True)  # artifact storage path
    cv_facts = Column(JSON, nullable=True)  # verified facts allowlist
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    applications = relationship("Application", back_populates="candidate", cascade="all, delete-orphan")
    resumes = relationship("ResumeArtifact", back_populates="candidate", cascade="all, delete-orphan")
    evaluations = relationship("ResumeEvaluation", back_populates="candidate", cascade="all, delete-orphan")
    contacts = relationship("Contact", back_populates="candidate", cascade="all, delete-orphan")
    campaigns = relationship("Campaign", back_populates="candidate", cascade="all, delete-orphan")
    audit_events = relationship("AuditEvent", back_populates="candidate", cascade="all, delete-orphan")
    settings = relationship("UserSettings", back_populates="candidate", uselist=False, cascade="all, delete-orphan")


class JobSource(enum.Enum):
    GREENHOUSE = "greenhouse"
    LEVER = "lever"
    ASHBY = "ashby"
    WORKDAY = "workday"
    DIRECT_EMAIL = "direct_email"
    OTHER = "other"


class Job(Base):
    __tablename__ = "jobs"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    legacy_id = Column(String(100), nullable=True)  # Legacy ID if migrated
    canonical_url = Column(String(1000), nullable=False, index=True)
    ats_requisition_id = Column(String(200), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    company = Column(String(255), nullable=False, index=True)
    location = Column(String(255), nullable=True)
    work_mode = Column(String(50), nullable=True)  # remote, hybrid, onsite
    seniority = Column(String(50), nullable=True)
    description = Column(Text, nullable=True)
    raw_data = Column(JSON, nullable=True)  # preserve source provenance/raw data
    source = Column(Enum(JobSource), nullable=False, default=JobSource.OTHER)
    source_url = Column(String(1000), nullable=True)
    discovered_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    is_duplicate = Column(Boolean, default=False, nullable=False)
    duplicate_of = Column(GUID(), ForeignKey("jobs.id"), nullable=True)

    match_assessments = relationship("MatchAssessment", back_populates="job", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("canonical_url", name="uq_jobs_canonical_url"),
        Index("ix_jobs_company_title", "company", "title"),
    )


class MatchAssessment(Base):
    __tablename__ = "match_assessments"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    job_id = Column(GUID(), ForeignKey("jobs.id"), nullable=False, index=True)
    score = Column(Numeric(5, 2), nullable=False)  # 0-100
    score_band = Column(String(20), nullable=True)  # e.g. "high", "medium", "low"
    rationale = Column(Text, nullable=True)
    hard_flags = Column(JSON, nullable=True)  # hard eligibility conflicts, visible separately
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    job = relationship("Job", back_populates="match_assessments")


class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(GUID(), ForeignKey("candidate_profiles.id"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    daily_target = Column(Integer, nullable=False, default=50)  # configurable, not hard-coded cap
    filters = Column(JSON, nullable=True)  # locations, roles, seniority, work_mode, sources, channels
    time_window = Column(String(100), nullable=True)
    status = Column(String(50), nullable=False, default="draft")  # draft, active, paused, cancelled, completed
    jobs_discovered = Column(Integer, default=0, nullable=False)
    jobs_unique = Column(Integer, default=0, nullable=False)
    jobs_scored = Column(Integer, default=0, nullable=False)
    packets_prepared = Column(Integer, default=0, nullable=False)
    awaiting_review = Column(Integer, default=0, nullable=False)
    platform_submitted = Column(Integer, default=0, nullable=False)
    email_submitted = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    candidate = relationship("CandidateProfile", back_populates="campaigns")
    applications = relationship("Application", back_populates="campaign", cascade="all, delete-orphan")


class ApplicationStatus(enum.Enum):
    DISCOVERED = "discovered"
    PREPARED = "prepared"
    AWAITING_REVIEW = "awaiting_review"
    PLATFORM_CONFIRMED = "platform_confirmed"
    EMAIL_CONFIRMED = "email_confirmed"
    FOLLOW_UP_SENT = "follow_up_sent"
    REPLY_RECEIVED = "reply_received"
    INTERVIEW = "interview"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


class Application(Base):
    __tablename__ = "applications"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    legacy_id = Column(String(100), nullable=True)  # Legacy ID if migrated
    campaign_id = Column(GUID(), ForeignKey("campaigns.id"), nullable=False, index=True)
    job_id = Column(GUID(), ForeignKey("jobs.id"), nullable=False, index=True)
    candidate_id = Column(GUID(), ForeignKey("candidate_profiles.id"), nullable=False, index=True)
    status = Column(Enum(ApplicationStatus), default=ApplicationStatus.DISCOVERED, nullable=False, index=True)
    channel = Column(String(50), nullable=False)  # platform, email
    applied_at = Column(DateTime, nullable=True)  # user-confirmed submission timestamp
    confirmed_by_user = Column(Boolean, default=False, nullable=False)
    confirmation_notes = Column(Text, nullable=True)
    resume_artifact_id = Column(GUID(), ForeignKey("resume_artifacts.id"), nullable=True)
    cover_letter_artifact_id = Column(GUID(), ForeignKey("resume_artifacts.id"), nullable=True)
    application_url = Column(String(1000), nullable=True)
    match_score = Column(Numeric(5, 2), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    campaign = relationship("Campaign", back_populates="applications")
    job = relationship("Job", back_populates="applications")
    candidate = relationship("CandidateProfile", back_populates="applications")
    resume_artifact = relationship("ResumeArtifact", foreign_keys=[resume_artifact_id])
    cover_letter_artifact = relationship("ResumeArtifact", foreign_keys=[cover_letter_artifact_id])
    audit_events = relationship("AuditEvent", back_populates="application", cascade="all, delete-orphan")
    followups = relationship("FollowUp", back_populates="application", cascade="all, delete-orphan")
    nudges = relationship("OrganizationNudge", back_populates="application", cascade="all, delete-orphan")
    email_draft = relationship("EmailDraft", back_populates="application", uselist=False, cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("job_id", "candidate_id", name="uq_applications_job_candidate"),
    )


class ResumeArtifact(Base):
    __tablename__ = "resume_artifacts"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(GUID(), ForeignKey("candidate_profiles.id"), nullable=True, index=True)
    job_id = Column(GUID(), ForeignKey("jobs.id"), nullable=True, index=True)
    version = Column(Integer, default=1, nullable=False)
    checksum = Column(String(64), nullable=True)  # SHA-256 of artifact bytes
    file_path = Column(String(500), nullable=False)  # local artifact storage path
    file_type = Column(String(20), nullable=False)  # pdf, html, tex
    is_tailored = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    candidate = relationship("CandidateProfile", back_populates="resumes")
    job = relationship("Job")


class Contact(Base):
    __tablename__ = "contacts"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(GUID(), ForeignKey("candidate_profiles.id"), nullable=False, index=True)
    application_id = Column(GUID(), ForeignKey("applications.id"), nullable=True, index=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=True)
    company = Column(String(255), nullable=True)
    role = Column(String(255), nullable=True)
    source_provenance = Column(Text, nullable=True)  # job posting contact, public org contact, user-provided
    contact_type = Column(String(50), nullable=True)  # recruiter, hiring_manager, other
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    candidate = relationship("CandidateProfile", back_populates="contacts")
    application = relationship("Application")


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(GUID(), ForeignKey("candidate_profiles.id"), nullable=False, index=True)
    application_id = Column(GUID(), ForeignKey("applications.id"), nullable=True, index=True)
    event_type = Column(String(100), nullable=False)  # generated, edited, approved, submitted, sent, etc.
    event_data = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    candidate = relationship("CandidateProfile", back_populates="audit_events")
    application = relationship("Application", back_populates="audit_events")


class ReviewQueue(Base):
    __tablename__ = "review_queue"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    application_id = Column(GUID(), ForeignKey("applications.id"), nullable=False, index=True, unique=True)
    job_id = Column(GUID(), ForeignKey("jobs.id"), nullable=False, index=True)
    packet_ready = Column(Boolean, default=False, nullable=False)
    reviewed_by_user = Column(Boolean, default=False, nullable=False)
    user_decision = Column(String(50), nullable=True)  # approve, reject, edit
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    reviewed_at = Column(DateTime, nullable=True)

    application = relationship("Application")
    job = relationship("Job")


class UserSettings(Base):
    __tablename__ = "user_settings"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(GUID(), ForeignKey("candidate_profiles.id"), nullable=False, index=True, unique=True)
    daily_target = Column(Integer, default=50, nullable=False)
    followup_default_days = Column(Integer, default=5, nullable=False)
    email_integration_enabled = Column(Boolean, default=False, nullable=False)
    oauth_provider = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    candidate = relationship("CandidateProfile", back_populates="settings")


class FollowUp(Base):
    __tablename__ = "follow_ups"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    application_id = Column(GUID(), ForeignKey("applications.id"), nullable=False, index=True)
    scheduled_date = Column(DateTime, nullable=False)  # 5 calendar days default
    status = Column(String(50), default="draft", nullable=False)  # draft, sent, snoozed, dismissed
    draft_body = Column(Text, nullable=True)
    sent_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    application = relationship("Application", back_populates="followups")


class OrganizationNudge(Base):
    __tablename__ = "organization_nudges"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    application_id = Column(GUID(), ForeignKey("applications.id"), nullable=False, index=True)
    contact_id = Column(GUID(), ForeignKey("contacts.id"), nullable=True, index=True)
    message = Column(Text, nullable=True)
    status = Column(String(50), default="draft", nullable=False)  # draft, sent
    sent_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    application = relationship("Application", back_populates="nudges")
    contact = relationship("Contact")


class EmailDraft(Base):
    __tablename__ = "email_drafts"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    application_id = Column(GUID(), ForeignKey("applications.id"), nullable=False, index=True, unique=True)
    recipient = Column(String(255), nullable=False)  # explicit recipient only — never guessed
    subject = Column(String(500), nullable=False)
    body = Column(Text, nullable=False)
    resume_artifact_id = Column(GUID(), ForeignKey("resume_artifacts.id"), nullable=True)
    status = Column(String(50), default="draft", nullable=False)  # draft, sent
    sent_at = Column(DateTime, nullable=True)
    provider = Column(String(50), nullable=True)  # gmail, local_draft, etc.
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    application = relationship("Application", back_populates="email_draft")
    resume_artifact = relationship("ResumeArtifact")


class ResumeEvaluation(Base):
    __tablename__ = "resume_evaluations"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    resume_artifact_id = Column(GUID(), ForeignKey("resume_artifacts.id"), nullable=False, index=True)
    job_id = Column(GUID(), ForeignKey("jobs.id"), nullable=False, index=True)
    candidate_id = Column(GUID(), ForeignKey("candidate_profiles.id"), nullable=False, index=True)
    evaluation_engine = Column(String(100), nullable=False, default="hiring-agent")
    engine_version = Column(String(100), nullable=True)
    role_name = Column(String(100), nullable=False)
    overall_score = Column(Numeric(5, 2), nullable=False)
    max_score = Column(Numeric(5, 2), nullable=False)
    ats_score = Column(Numeric(5, 2), nullable=False, default=0)
    ats_max_score = Column(Numeric(5, 2), nullable=False, default=100)
    status = Column(String(50), nullable=False, default="pending")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    completed_at = Column(DateTime, nullable=True)
    error_message = Column(Text, nullable=True)
    raw_result = Column(JSON, nullable=True)

    candidate = relationship("CandidateProfile", back_populates="evaluations")
    job = relationship("Job")
    resume_artifact = relationship("ResumeArtifact")
    categories = relationship("ResumeEvaluationCategory", back_populates="evaluation", cascade="all, delete-orphan")
    improvement_recommendations = relationship("ResumeImprovementRecommendation", back_populates="evaluation", cascade="all, delete-orphan")


class ResumeEvaluationCategory(Base):
    __tablename__ = "resume_evaluation_categories"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    evaluation_id = Column(GUID(), ForeignKey("resume_evaluations.id"), nullable=False, index=True)
    category_key = Column(String(100), nullable=False)
    category_label = Column(String(200), nullable=False)
    score = Column(Numeric(5, 2), nullable=False)
    max_score = Column(Integer, nullable=False)
    evidence = Column(Text, nullable=False)
    weight = Column(Numeric(5, 2), nullable=True)

    evaluation = relationship("ResumeEvaluation", back_populates="categories")


class ResumeEvidence(Base):
    __tablename__ = "resume_evidence"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    evaluation_id = Column(GUID(), ForeignKey("resume_evaluations.id"), nullable=False, index=True)
    evidence_type = Column(String(100), nullable=False)
    evidence_text = Column(Text, nullable=False)
    source_location = Column(String(200), nullable=True)
    relevance_score = Column(Numeric(3, 2), nullable=True)

    evaluation = relationship("ResumeEvaluation")


class ResumeImprovementRecommendation(Base):
    __tablename__ = "resume_improvement_recommendations"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    evaluation_id = Column(GUID(), ForeignKey("resume_evaluations.id"), nullable=False, index=True)
    problem = Column(Text, nullable=False)
    evidence_from_resume = Column(Text, nullable=False)
    relevant_job_requirement = Column(Text, nullable=False)
    suggested_change = Column(Text, nullable=False)
    reason = Column(Text, nullable=False)
    expected_impact = Column(Text, nullable=False)
    needs_user_input = Column(Boolean, default=False, nullable=False)
    misrepresentation_risk = Column(String(50), nullable=False, default="low")
    status = Column(String(50), nullable=False, default="proposed")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    evaluation = relationship("ResumeEvaluation", back_populates="improvement_recommendations")


class ResumeVersion(Base):
    __tablename__ = "resume_versions"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    resume_artifact_id = Column(GUID(), ForeignKey("resume_artifacts.id"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    file_path = Column(String(500), nullable=False)
    checksum = Column(String(64), nullable=True)
    file_type = Column(String(20), nullable=False)
    is_improved = Column(Boolean, default=False, nullable=False)
    improvement_source_evaluation_id = Column(GUID(), ForeignKey("resume_evaluations.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    approved_at = Column(DateTime, nullable=True)
    approved_by_user = Column(Boolean, default=False, nullable=False)

    resume_artifact = relationship("ResumeArtifact")
    improvement_source = relationship("ResumeEvaluation")


class ResumeVersionComparison(Base):
    __tablename__ = "resume_version_comparisons"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    version_a_id = Column(GUID(), ForeignKey("resume_versions.id"), nullable=False, index=True)
    version_b_id = Column(GUID(), ForeignKey("resume_versions.id"), nullable=False, index=True)
    score_a = Column(Numeric(5, 2), nullable=True)
    score_b = Column(Numeric(5, 2), nullable=True)
    score_delta = Column(Numeric(5, 2), nullable=True)
    ats_score_a = Column(Numeric(5, 2), nullable=True)
    ats_score_b = Column(Numeric(5, 2), nullable=True)
    category_deltas = Column(JSON, nullable=True)
    added_content = Column(Text, nullable=True)
    removed_content = Column(Text, nullable=True)
    rewritten_content = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    version_a = relationship("ResumeVersion", foreign_keys=[version_a_id])
    version_b = relationship("ResumeVersion", foreign_keys=[version_b_id])


class PipelineRun(Base):
    """
    Automated application pipeline run — native to just get me a job.

    One run = one execution of the end-to-end pipeline:
    discover → score → order → tailor resume → apply → report.
    Driven by user-supplied parameters and a single go-ahead.
    """

    __tablename__ = "pipeline_runs"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(GUID(), ForeignKey("candidate_profiles.id"), nullable=False, index=True)
    campaign_id = Column(GUID(), ForeignKey("campaigns.id"), nullable=True, index=True)

    # User-supplied parameters
    roles = Column(JSON, nullable=True)          # target role keywords
    locations = Column(JSON, nullable=True)      # target location keywords
    work_mode = Column(String(50), nullable=True)  # remote / hybrid / onsite
    seniority = Column(String(50), nullable=True)
    min_target = Column(Integer, nullable=False, default=10)  # minimum applications
    score_threshold = Column(Numeric(5, 2), nullable=True)   # min match score to apply
    auto_apply = Column(Boolean, nullable=False, default=False)  # attempt to submit

    # Lifecycle
    status = Column(String(50), nullable=False, default="queued")  # queued, running, completed, failed
    progress_pct = Column(Integer, default=0, nullable=False)

    # Counters
    jobs_discovered = Column(Integer, default=0, nullable=False)
    jobs_scored = Column(Integer, default=0, nullable=False)
    jobs_tailored = Column(Integer, default=0, nullable=False)
    jobs_applied = Column(Integer, default=0, nullable=False)

    # Results snapshot (JSON) — per-job outcomes
    results = Column(JSON, nullable=True)
    error = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    completed_at = Column(DateTime, nullable=True)

    candidate = relationship("CandidateProfile")
    campaign = relationship("Campaign")


class EvaluationRubric(Base):
    __tablename__ = "evaluation_rubrics"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    role_name = Column(String(100), nullable=False, unique=True)
    position_title = Column(String(200), nullable=False)
    categories = Column(JSON, nullable=False)
    bonus_max = Column(Integer, nullable=False)
    bonus_rules = Column(JSON, nullable=True)
    min_final_score = Column(Integer, nullable=False)
    max_final_score = Column(Integer, nullable=False)
    criteria_source = Column(Text, nullable=False)
    system_message_source = Column(Text, nullable=False)
    version = Column(String(50), nullable=False)
    source_commit = Column(String(100), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    is_active = Column(Boolean, default=False, nullable=False)

