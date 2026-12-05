"""
Email API — email application workflow. Draft only; user sends.
Only explicit recipients (from listing or user input) — never guessed.
"""

from fastapi import APIRouter, HTTPException
from typing import List, Optional
from uuid import UUID
from app.core.database import SessionLocal
from app.models import EmailDraft, Application, AuditEvent, CandidateProfile, ResumeArtifact, Job
from app.schemas import (
    EmailDraftResponse, EmailDraftCreate,
    AuditEventCreate,
)
import os, uuid

router = APIRouter()


@router.post("/", response_model=EmailDraftResponse)
def create_email_draft(draft: EmailDraftCreate):
    db = SessionLocal()
    try:
        app = db.query(Application).filter(Application.id == draft.application_id).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found")

        db_draft = EmailDraft(
            application_id=draft.application_id,
            recipient=draft.recipient,
            subject=draft.subject,
            body=draft.body,
            provider=draft.provider,
            status="draft",
        )
        db.add(db_draft)
        db.commit()
        db.refresh(db_draft)
        return db_draft
    finally:
        db.close()


@router.get("/", response_model=List[EmailDraftResponse])
def list_email_drafts():
    db = SessionLocal()
    try:
        return db.query(EmailDraft).all()
    finally:
        db.close()


@router.get("/{draft_id}", response_model=EmailDraftResponse)
def get_email_draft(draft_id: UUID):
    db = SessionLocal()
    try:
        d = db.query(EmailDraft).filter(EmailDraft.id == draft_id).first()
        if not d:
            raise HTTPException(status_code=404, detail="Email draft not found")
        return d
    finally:
        db.close()


@router.patch("/{draft_id}", response_model=EmailDraftResponse)
def update_email_draft(draft_id: UUID, update: EmailDraftCreate):
    db = SessionLocal()
    try:
        d = db.query(EmailDraft).filter(EmailDraft.id == draft_id).first()
        if not d:
            raise HTTPException(status_code=404, detail="Email draft not found")
        for field, value in update.model_dump(exclude_unset=True).items():
            setattr(d, field, value)
        db.commit()
        db.refresh(d)
        return d
    finally:
        db.close()


@router.post("/{draft_id}/send", response_model=EmailDraftResponse)
def mark_email_sent(draft_id: UUID):
    """
    User sends the email. This records the send status — the actual sending
    is performed by the user via their email client (draft opened locally)
    or via an authorized provider integration.
    """
    from datetime import datetime
    db = SessionLocal()
    try:
        d = db.query(EmailDraft).filter(EmailDraft.id == draft_id).first()
        if not d:
            raise HTTPException(status_code=404, detail="Email draft not found")
        d.status = "sent"
        d.sent_at = datetime.utcnow()

        # Update application status
        app = db.query(Application).filter(Application.id == d.application_id).first()
        if app:
            app.status = "email_confirmed"
            app.confirmed_by_user = True
            app.applied_at = datetime.utcnow()

        # Audit event
        cand = db.query(CandidateProfile).filter(CandidateProfile.id == app.candidate_id).first()
        ev = AuditEvent(
            candidate_id=app.candidate_id,
            application_id=d.application_id,
            event_type="email_sent",
            event_data={"recipient": d.recipient, "subject": d.subject},
        )
        db.add(ev)
        db.commit()
        db.refresh(d)
        return d
    finally:
        db.close()


@router.post("/generate-draft", response_model=EmailDraftResponse)
def generate_email_draft(request: dict):
    """
    Auto-generate an email draft for a job application using AI.
    Input: { job_id, recipient?, subject?, tone? }
    Creates a draft email tailored to the job and candidate profile.
    """
    if not payload or not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="request must be an object")

    job_id = payload.get("job_id")
    recipient = payload.get("recipient", "")
    subject = payload.get("subject", "")
    tone = payload.get("tone", "professional")

    if not job_id:
        raise HTTPException(status_code=400, detail="job_id is required")

    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.id == UUID(job_id)).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")

        # Build email body
        subject_line = subject or f"Application for {job.title} - {candidate.full_name}"
        body = _build_email_body(candidate, job, tone, recipient)

        db_draft = EmailDraft(
            application_id=None,
            recipient=recipient,
            subject=subject_line,
            body=body,
            provider=None,
            status="draft",
        )
        db.add(db_draft)
        db.commit()
        db.refresh(db_draft)
        return db_draft
    finally:
        db.close()


def _build_email_body(candidate, job, tone: str, recipient: str) -> str:
    """Build a tailored email body based on candidate, job, and tone."""
    name = candidate.full_name or "Candidate"
    email = candidate.email or ""
    phone = candidate.phone or ""
    location = candidate.location or ""

    if tone == "casual":
        greeting = "Hi there,"
        opening = f"I came across the {job.title} position at {job.company} and wanted to reach out."
        body_text = f"""
I've been following {job.company}'s work and wanted to reach out about the {job.title} position.

{job.description[:500] if job.description else ''}

My background includes enterprise applications and platform engineering with experience in AI/ML applications, backend services, and SAP integrations. I've led teams of 7-8 developers and managed production delivery across 71 repositories.

I've attached my tailored CV for your review. I'd love to discuss how my experience aligns with your team's needs.

Best regards,
{name}
{email} | {phone} | {location}
"""
    else:
        greeting = "Dear Hiring Manager,"
        opening = f"I am writing to formally apply for the {job.title} position at {job.company}."
        body_text = f"""
{opening}

With a strong background in enterprise applications and platform engineering, I bring hands-on experience in AI/ML systems, backend development, and SAP integrations. I have successfully led teams of 7-8 developers and managed production delivery across 71 repositories, including migrating five applications to production and supporting Android pilot releases.

My technical expertise includes:
• Enterprise IAM platforms (SSO, OAuth 2.0, RBAC, SCIM)
• AI/LLM platforms with FastAPI, Azure OpenAI, and retrieval systems
• Backend development with Python, FastAPI, Node.js, and SAP CPI
• Cloud infrastructure on AWS and Azure
• Team leadership across 71-repository application estates

I have tailored my CV specifically for this role and attached it for your review. I am confident that my experience in enterprise application delivery, AI platform development, and team leadership would make me a strong addition to {job.company}.

I would welcome the opportunity to discuss how my skills and experience align with your requirements. Thank you for your time and consideration.

Sincerely,
{name}
{email} | {phone} | {location}
"""

    return f"{greeting}\n\n{body_text}"