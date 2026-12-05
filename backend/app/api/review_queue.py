"""
Review Queue API — application packets ready for user review.
"""

from fastapi import APIRouter, HTTPException
from typing import List, Optional
from uuid import UUID
from app.core.database import SessionLocal
from app import models
from app.models import ReviewQueue, Application, Job, AuditEvent, CandidateProfile
from app.schemas import AuditEventCreate

router = APIRouter()


@router.get("/", response_model=List[dict])
def list_review_queue():
    """List all items in the review queue with job and application details."""
    db = SessionLocal()
    try:
        items = db.query(ReviewQueue).all()
        result = []
        for item in items:
            app = db.query(Application).filter(Application.id == item.application_id).first()
            job = db.query(Job).filter(Job.id == item.job_id).first() if item.job_id else None
            result.append({
                "id": str(item.id),
                "application_id": str(item.application_id),
                "job_id": str(item.job_id) if item.job_id else None,
                "job_title": job.title if job else None,
                "job_company": job.company if job else None,
                "packet_ready": item.packet_ready,
                "reviewed_by_user": item.reviewed_by_user,
                "user_decision": item.user_decision,
                "created_at": item.created_at.isoformat() if item.created_at else None,
                "reviewed_at": item.reviewed_at.isoformat() if item.reviewed_at else None,
            })
        return result
    finally:
        db.close()


@router.post("/{item_id}/review")
def review_packet(item_id: UUID, request: dict):
    """
    User reviews an application packet. Decision: approve, reject, or edit.
    This is the explicit user action required before submission.
    """
    from datetime import datetime
    db = SessionLocal()
    try:
        item = db.query(ReviewQueue).filter(ReviewQueue.id == item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail="Review queue item not found")

        decision = request.get("decision")  # approve, reject, edit
        notes = request.get("notes")

        if decision not in ("approve", "reject", "edit"):
            raise HTTPException(status_code=400, detail="Invalid decision")

        item.reviewed_by_user = True
        item.user_decision = decision
        item.reviewed_at = datetime.utcnow()

        if decision == "approve":
            item.packet_ready = True
            # Update application status to awaiting review -> ready
            app = db.query(Application).filter(Application.id == item.application_id).first()
            if app:
                app.status = models.ApplicationStatus.PREPARED  # ready for user to submit
        elif decision == "reject":
            item.packet_ready = False
            app = db.query(Application).filter(Application.id == item.application_id).first()
            if app:
                app.status = models.ApplicationStatus.WITHDRAWN

        # Audit event
        app = db.query(Application).filter(Application.id == item.application_id).first()
        cand_id = app.candidate_id if app else None
        ev = AuditEvent(
            candidate_id=cand_id,
            application_id=item.application_id,
            event_type="packet_reviewed",
            event_data={"decision": decision, "notes": notes},
        )
        db.add(ev)
        db.commit()
        db.refresh(item)

        return {"id": str(item.id), "decision": decision, "packet_ready": item.packet_ready}
    finally:
        db.close()


@router.get("/{item_id}", response_model=dict)
def get_review_item(item_id: UUID):
    db = SessionLocal()
    try:
        item = db.query(ReviewQueue).filter(ReviewQueue.id == item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail="Review queue item not found")
        app = db.query(Application).filter(Application.id == item.application_id).first()
        job = db.query(Job).filter(Job.id == item.job_id).first() if item.job_id else None
        return {
            "id": str(item.id),
            "application_id": str(item.application_id),
            "job_id": str(item.job_id) if item.job_id else None,
            "job_title": job.title if job else None,
            "job_company": job.company if job else None,
            "job_description": job.description if job else None,
            "packet_ready": item.packet_ready,
            "reviewed_by_user": item.reviewed_by_user,
            "user_decision": item.user_decision,
            "created_at": item.created_at.isoformat() if item.created_at else None,
        }
    finally:
        db.close()
