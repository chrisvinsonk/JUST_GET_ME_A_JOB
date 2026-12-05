"""
Settings API — user settings, daily target, integrations.
"""

from fastapi import APIRouter, HTTPException
from typing import List
from uuid import UUID
from app.core.database import SessionLocal
from app.models import UserSettings, CandidateProfile
from app.schemas import SettingsResponse, SettingsBase

router = APIRouter()


@router.get("/", response_model=List[SettingsResponse])
def list_settings():
    db = SessionLocal()
    try:
        return db.query(UserSettings).all()
    finally:
        db.close()


@router.get("/{candidate_id}", response_model=SettingsResponse)
def get_settings(candidate_id: UUID):
    db = SessionLocal()
    try:
        s = db.query(UserSettings).filter(UserSettings.candidate_id == candidate_id).first()
        if not s:
            raise HTTPException(status_code=404, detail="Settings not found")
        return s
    finally:
        db.close()


@router.post("/", response_model=SettingsResponse)
def create_settings(settings_in: SettingsBase):
    db = SessionLocal()
    try:
        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")
        db_s = UserSettings(candidate_id=candidate.id, **settings_in.model_dump())
        db.add(db_s)
        db.commit()
        db.refresh(db_s)
        return db_s
    finally:
        db.close()


@router.patch("/{candidate_id}", response_model=SettingsResponse)
def update_settings(candidate_id: UUID, update: SettingsBase):
    db = SessionLocal()
    try:
        s = db.query(UserSettings).filter(UserSettings.candidate_id == candidate_id).first()
        if not s:
            raise HTTPException(status_code=404, detail="Settings not found")
        for field, value in update.model_dump(exclude_unset=True).items():
            setattr(s, field, value)
        db.commit()
        db.refresh(s)
        return s
    finally:
        db.close()
