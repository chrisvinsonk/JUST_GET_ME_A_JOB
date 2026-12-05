"""
Campaign API — campaign engine with configurable target, durable queue, dashboard metrics.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from uuid import UUID
from sqlalchemy import func
from app.core.database import SessionLocal
from app.models import Campaign, Application, Job, MatchAssessment, CandidateProfile
from app.schemas import (
    CampaignResponse, CampaignCreate, CampaignUpdate,
    ApplicationResponse, ApplicationCreate, DashboardMetrics,
)

router = APIRouter()


@router.post("/", response_model=CampaignResponse)
def create_campaign(campaign: CampaignCreate):
    db = SessionLocal()
    try:
        # Use first candidate profile (auth would resolve in production)
        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")

        db_campaign = Campaign(
            candidate_id=candidate.id,
            name=campaign.name,
            daily_target=campaign.daily_target,
            filters=campaign.filters or {},
            time_window=campaign.time_window,
            status="draft",
        )
        db.add(db_campaign)
        db.commit()
        db.refresh(db_campaign)
        return db_campaign
    finally:
        db.close()


@router.get("/", response_model=List[CampaignResponse])
def list_campaigns():
    db = SessionLocal()
    try:
        return db.query(Campaign).all()
    finally:
        db.close()


@router.get("/{campaign_id}", response_model=CampaignResponse)
def get_campaign(campaign_id: UUID):
    db = SessionLocal()
    try:
        c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
        if not c:
            raise HTTPException(status_code=404, detail="Campaign not found")
        return c
    finally:
        db.close()


@router.patch("/{campaign_id}", response_model=CampaignResponse)
def update_campaign(campaign_id: UUID, update: CampaignUpdate):
    db = SessionLocal()
    try:
        c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
        if not c:
            raise HTTPException(status_code=404, detail="Campaign not found")
        for field, value in update.model_dump(exclude_unset=True).items():
            setattr(c, field, value)
        db.commit()
        db.refresh(c)
        return c
    finally:
        db.close()


@router.post("/{campaign_id}/start")
def start_campaign(campaign_id: UUID):
    db = SessionLocal()
    try:
        c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
        if not c:
            raise HTTPException(status_code=404, detail="Campaign not found")
        c.status = "active"
        db.commit()
        return {"status": "started", "campaign_id": str(campaign_id)}
    finally:
        db.close()


@router.post("/{campaign_id}/pause")
def pause_campaign(campaign_id: UUID):
    db = SessionLocal()
    try:
        c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
        if not c:
            raise HTTPException(status_code=404, detail="Campaign not found")
        c.status = "paused"
        db.commit()
        return {"status": "paused", "campaign_id": str(campaign_id)}
    finally:
        db.close()


@router.post("/{campaign_id}/cancel")
def cancel_campaign(campaign_id: UUID):
    db = SessionLocal()
    try:
        c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
        if not c:
            raise HTTPException(status_code=404, detail="Campaign not found")
        c.status = "cancelled"
        db.commit()
        return {"status": "cancelled", "campaign_id": str(campaign_id)}
    finally:
        db.close()


@router.get("/{campaign_id}/metrics", response_model=DashboardMetrics)
def campaign_metrics(campaign_id: UUID):
    db = SessionLocal()
    try:
        c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
        if not c:
            raise HTTPException(status_code=404, detail="Campaign not found")

        total_apps = db.query(Application).filter(Application.campaign_id == campaign_id).count()
        platform_confirmed = db.query(Application).filter(
            Application.campaign_id == campaign_id,
            Application.status == "platform_confirmed",
        ).count()
        email_confirmed = db.query(Application).filter(
            Application.campaign_id == campaign_id,
            Application.status == "email_confirmed",
        ).count()
        awaiting_review = db.query(Application).filter(
            Application.campaign_id == campaign_id,
            Application.status == "awaiting_review",
        ).count()

        return DashboardMetrics(
            target=c.daily_target,
            jobs_discovered=c.jobs_discovered,
            unique_jobs=c.jobs_unique,
            scored_jobs=c.jobs_scored,
            prepared_packets=c.packets_prepared,
            awaiting_review=awaiting_review,
            platform_confirmed=platform_confirmed,
            email_confirmed=email_confirmed,
            replies=0,
            interviews=0,
            follow_ups=0,
        )
    finally:
        db.close()


@router.post("/{campaign_id}/applications", response_model=ApplicationResponse)
def create_application(campaign_id: UUID, app: ApplicationCreate):
    db = SessionLocal()
    try:
        db_app = Application(
            campaign_id=campaign_id,
            job_id=app.job_id,
            channel=app.channel,
            application_url=app.application_url,
        )
        db.add(db_app)
        db.commit()
        db.refresh(db_app)
        return db_app
    finally:
        db.close()


@router.get("/{campaign_id}/applications", response_model=List[ApplicationResponse])
def list_applications(campaign_id: UUID):
    db = SessionLocal()
    try:
        return db.query(Application).filter(Application.campaign_id == campaign_id).all()
    finally:
        db.close()
