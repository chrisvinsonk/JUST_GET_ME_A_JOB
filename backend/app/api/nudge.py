"""
Nudge API — post-application organization nudge draft (user sends).
One relevant contact by default, with source provenance stored.
"""

from fastapi import APIRouter, HTTPException
from typing import List, Optional
from uuid import UUID
from app.core.database import SessionLocal
from app.models import OrganizationNudge, Application, Contact, AuditEvent, CandidateProfile
from app.schemas import NudgeResponse, NudgeCreate

router = APIRouter()


@router.post("/", response_model=NudgeResponse)
def create_nudge(nudge: NudgeCreate):
    db = SessionLocal()
    try:
        app = db.query(Application).filter(Application.id == nudge.application_id).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found")
        # Nudge only offered after platform submission confirmed
        if app.status != "platform_confirmed":
            raise HTTPException(status_code=400, detail="Nudge only available after platform submission is confirmed")

        db_nudge = OrganizationNudge(
            application_id=nudge.application_id,
            contact_id=nudge.contact_id,
            message=nudge.message,
            status="draft",
        )
        db.add(db_nudge)
        db.commit()
        db.refresh(db_nudge)
        return db_nudge
    finally:
        db.close()


@router.get("/", response_model=List[NudgeResponse])
def list_nudges():
    db = SessionLocal()
    try:
        return db.query(OrganizationNudge).all()
    finally:
        db.close()


@router.get("/{nudge_id}", response_model=NudgeResponse)
def get_nudge(nudge_id: UUID):
    db = SessionLocal()
    try:
        n = db.query(OrganizationNudge).filter(OrganizationNudge.id == nudge_id).first()
        if not n:
            raise HTTPException(status_code=404, detail="Nudge not found")
        return n
    finally:
        db.close()


@router.patch("/{nudge_id}", response_model=NudgeResponse)
def update_nudge(nudge_id: UUID, update: NudgeCreate):
    db = SessionLocal()
    try:
        n = db.query(OrganizationNudge).filter(OrganizationNudge.id == nudge_id).first()
        if not n:
            raise HTTPException(status_code=404, detail="Nudge not found")
        for field, value in update.model_dump(exclude_unset=True).items():
            setattr(n, field, value)
        db.commit()
        db.refresh(n)
        return n
    finally:
        db.close()


@router.post("/{nudge_id}/send")
def mark_nudge_sent(nudge_id: UUID):
    from datetime import datetime
    db = SessionLocal()
    try:
        n = db.query(OrganizationNudge).filter(OrganizationNudge.id == nudge_id).first()
        if not n:
            raise HTTPException(status_code=404, detail="Nudge not found")
        n.status = "sent"
        n.sent_at = datetime.utcnow()
        db.commit()
        db.refresh(n)
        return n
    finally:
        db.close()
