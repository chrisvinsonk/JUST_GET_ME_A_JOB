"""
Profile API — candidate profile with verified facts.
"""

from fastapi import APIRouter, HTTPException
from typing import List, Optional
from uuid import UUID
from app.core.database import SessionLocal
from app.models import CandidateProfile
from app.schemas import CandidateProfileResponse, CandidateProfileCreate, CandidateProfileUpdate

router = APIRouter()


@router.get("/", response_model=List[CandidateProfileResponse])
def list_profiles():
    db = SessionLocal()
    try:
        return db.query(CandidateProfile).all()
    finally:
        db.close()


@router.get("/{profile_id}", response_model=CandidateProfileResponse)
def get_profile(profile_id: UUID):
    db = SessionLocal()
    try:
        p = db.query(CandidateProfile).filter(CandidateProfile.id == profile_id).first()
        if not p:
            raise HTTPException(status_code=404, detail="Profile not found")
        return p
    finally:
        db.close()


@router.post("/", response_model=CandidateProfileResponse)
def create_profile(profile: CandidateProfileCreate):
    db = SessionLocal()
    try:
        db_p = CandidateProfile(**profile.model_dump())
        db.add(db_p)
        db.commit()
        db.refresh(db_p)
        return db_p
    finally:
        db.close()


@router.patch("/{profile_id}", response_model=CandidateProfileResponse)
def update_profile(profile_id: UUID, update: CandidateProfileUpdate):
    db = SessionLocal()
    try:
        p = db.query(CandidateProfile).filter(CandidateProfile.id == profile_id).first()
        if not p:
            raise HTTPException(status_code=404, detail="Profile not found")
        for field, value in update.model_dump(exclude_unset=True).items():
            setattr(p, field, value)
        db.commit()
        db.refresh(p)
        return p
    finally:
        db.close()
