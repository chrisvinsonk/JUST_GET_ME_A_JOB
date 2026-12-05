"""
Applications API — application CRUD, confirmation (user action), state machine.
"""

from fastapi import APIRouter, HTTPException
from typing import List, Optional
from uuid import UUID
from app.core.database import SessionLocal
from app.models import Application, Job, AuditEvent, CandidateProfile, ApplicationStatus
from app.schemas import ApplicationResponse, ApplicationCreate, ApplicationConfirm, AuditEventCreate

router = APIRouter()


@router.get("/", response_model=List[ApplicationResponse])
def list_applications():
    db = SessionLocal()
    try:
        return db.query(Application).all()
    finally:
        db.close()


@router.get("/{app_id}", response_model=ApplicationResponse)
def get_application(app_id: UUID):
    db = SessionLocal()
    try:
        app = db.query(Application).filter(Application.id == app_id).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found")
        return app
    finally:
        db.close()


@router.patch("/{app_id}", response_model=ApplicationResponse)
def update_application(app_id: UUID, update: ApplicationCreate):
    db = SessionLocal()
    try:
        app = db.query(Application).filter(Application.id == app_id).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found")
        for field, value in update.model_dump(exclude_unset=True).items():
            setattr(app, field, value)
        db.commit()
        db.refresh(app)
        return app
    finally:
        db.close()


@router.post("/{app_id}/confirm", response_model=ApplicationResponse)
def confirm_application(app_id: UUID, confirm: ApplicationConfirm):
    """
    User confirms a platform/email submission. This is the explicit user action
    required before any external submission is recorded.
    """
    db = SessionLocal()
    try:
        app = db.query(Application).filter(Application.id == app_id).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found")

        app.confirmed_by_user = confirm.confirmed
        if confirm.confirmed:
            from datetime import datetime
            app.applied_at = datetime.utcnow()
            app.status = ApplicationStatus.PLATFORM_CONFIRMED if app.channel == "platform" else ApplicationStatus.EMAIL_CONFIRMED
        if confirm.notes:
            app.confirmation_notes = confirm.notes

        # Audit event
        cand = db.query(CandidateProfile).filter(CandidateProfile.id == app.candidate_id).first()
        ev = AuditEvent(
            candidate_id=app.candidate_id,
            application_id=app.id,
            event_type="application_confirmed",
            event_data={"channel": app.channel, "confirmed": confirm.confirmed, "notes": confirm.notes},
        )
        db.add(ev)
        db.commit()
        db.refresh(app)
        return app
    finally:
        db.close()


@router.post("/{app_id}/packet-ready")
def mark_packet_ready(app_id: UUID):
    db = SessionLocal()
    try:
        app = db.query(Application).filter(Application.id == app_id).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found")
        app.status = "awaiting_review"
        db.commit()
        return {"status": "awaiting_review", "application_id": str(app_id)}
    finally:
        db.close()
