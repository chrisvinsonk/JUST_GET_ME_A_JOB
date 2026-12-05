"""
Follow-ups API — 5-calendar-day default follow-ups, draft only, suppress on reply.
"""

from fastapi import APIRouter, HTTPException
from typing import List, Optional
from uuid import UUID
from datetime import datetime, timedelta
from app.core.database import SessionLocal
from app.models import FollowUp, Application, AuditEvent, CandidateProfile
from app.schemas import FollowUpResponse, FollowUpCreate

router = APIRouter()


@router.post("/", response_model=FollowUpResponse)
def create_followup(fu: FollowUpCreate):
    db = SessionLocal()
    try:
        db_fu = FollowUp(
            application_id=fu.application_id,
            scheduled_date=fu.scheduled_date,
            draft_body=fu.draft_body,
            status="draft",
        )
        db.add(db_fu)
        db.commit()
        db.refresh(db_fu)
        return db_fu
    finally:
        db.close()


@router.get("/", response_model=List[FollowUpResponse])
def list_followups():
    db = SessionLocal()
    try:
        return db.query(FollowUp).all()
    finally:
        db.close()


@router.get("/{fu_id}", response_model=FollowUpResponse)
def get_followup(fu_id: UUID):
    db = SessionLocal()
    try:
        fu = db.query(FollowUp).filter(FollowUp.id == fu_id).first()
        if not fu:
            raise HTTPException(status_code=404, detail="Follow-up not found")
        return fu
    finally:
        db.close()


@router.patch("/{fu_id}", response_model=FollowUpResponse)
def update_followup(fu_id: UUID, update: FollowUpCreate):
    db = SessionLocal()
    try:
        fu = db.query(FollowUp).filter(FollowUp.id == fu_id).first()
        if not fu:
            raise HTTPException(status_code=404, detail="Follow-up not found")
        for field, value in update.model_dump(exclude_unset=True).items():
            setattr(fu, field, value)
        db.commit()
        db.refresh(fu)
        return fu
    finally:
        db.close()


@router.post("/{fu_id}/send")
def mark_followup_sent(fu_id: UUID):
    from datetime import datetime
    db = SessionLocal()
    try:
        fu = db.query(FollowUp).filter(FollowUp.id == fu_id).first()
        if not fu:
            raise HTTPException(status_code=404, detail="Follow-up not found")
        fu.status = "sent"
        fu.sent_at = datetime.utcnow()
        db.commit()
        db.refresh(fu)
        return fu
    finally:
        db.close()


@router.post("/{fu_id}/snooze")
def snooze_followup(fu_id: UUID, days: int = 3):
    from datetime import datetime, timedelta
    db = SessionLocal()
    try:
        fu = db.query(FollowUp).filter(FollowUp.id == fu_id).first()
        if not fu:
            raise HTTPException(status_code=404, detail="Follow-up not found")
        fu.scheduled_date = datetime.utcnow() + timedelta(days=days)
        fu.status = "draft"
        db.commit()
        db.refresh(fu)
        return fu
    finally:
        db.close()


@router.post("/{fu_id}/dismiss")
def dismiss_followup(fu_id: UUID):
    db = SessionLocal()
    try:
        fu = db.query(FollowUp).filter(FollowUp.id == fu_id).first()
        if not fu:
            raise HTTPException(status_code=404, detail="Follow-up not found")
        fu.status = "dismissed"
        db.commit()
        db.refresh(fu)
        return fu
    finally:
        db.close()
