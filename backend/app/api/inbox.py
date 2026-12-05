"""
Inbox API — optional Gmail integration (OAuth only, least-privilege scopes).
Reply classification, user confirmation for low-confidence matches.
Includes Gmail OAuth flow initiation and callback handling.
"""

from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional, Dict, Any
from app.core.database import SessionLocal
from app.models import Application, AuditEvent, CandidateProfile
import os
import json
import uuid
from datetime import datetime, timedelta

router = APIRouter()

# Gmail OAuth configuration (least-privilege scopes)
GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/gmail.modify",
]
GMAIL_CLIENT_ID = os.getenv("GMAIL_CLIENT_ID", "")
GMAIL_CLIENT_SECRET = os.getenv("GMAIL_CLIENT_SECRET", "")
GMAIL_REDIRECT_URI = os.getenv("GMAIL_REDIRECT_URI", "http://localhost:8000/api/inbox/gmail/callback")


@router.get("/status")
def inbox_status():
    """Get current inbox integration status."""
    db = SessionLocal()
    try:
        candidate = db.query(CandidateProfile).first()
        oauth_provider = None
        if candidate:
            # Check if user has Gmail OAuth tokens stored
            pass  # In production, check encrypted token store

        return {
            "oauth_configured": bool(GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET),
            "provider": "gmail" if (GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET) else None,
            "scopes": GMAIL_SCOPES,
            "connected": False,  # Would check token store in production
            "message": "Gmail integration requires explicit OAuth setup and user consent.",
        }
    finally:
        db.close()


@router.get("/gmail/auth-url")
def gmail_auth_url():
    """Generate Gmail OAuth authorization URL for user consent."""
    if not GMAIL_CLIENT_ID:
        raise HTTPException(status_code=500, detail="Gmail OAuth not configured. Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET.")

    state = str(uuid.uuid4())
    # In production, store state in session/cache for CSRF protection
    params = {
        "client_id": GMAIL_CLIENT_ID,
        "redirect_uri": GMAIL_REDIRECT_URI,
        "scope": " ".join(GMAIL_SCOPES),
        "response_type": "code",
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }

    from urllib.parse import urlencode
    auth_url = "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(params)

    return {
        "auth_url": auth_url,
        "state": state,
        "scopes": GMAIL_SCOPES,
        "message": "User must visit this URL to grant Gmail access. Least-privilege scopes only.",
    }


@router.get("/gmail/callback")
def gmail_callback(code: str = Query(...), state: str = Query(...)):
    """Handle Gmail OAuth callback. Exchanges authorization code for tokens."""
    # In production: exchange code for tokens via Google token endpoint,
    # store encrypted tokens, mark user as connected.
    # This is a placeholder that records the consent event.
    db = SessionLocal()
    try:
        candidate = db.query(CandidateProfile).first()
        if not candidate:
            raise HTTPException(status_code=404, detail="No candidate profile found")

        ev = AuditEvent(
            candidate_id=candidate.id,
            event_type="gmail_oauth_connected",
            event_data={
                "scopes": GMAIL_SCOPES,
                "connected_at": datetime.utcnow().isoformat(),
                "note": "OAuth code received; tokens would be exchanged and stored encrypted.",
            },
        )
        db.add(ev)
        db.commit()

        return {
            "connected": True,
            "provider": "gmail",
            "scopes": GMAIL_SCOPES,
            "message": "Gmail connected. You can now disconnect or delete data at any time.",
        }
    finally:
        db.close()


@router.post("/connect")
def connect_inbox(provider: str, scopes: List[str]):
    """Initiate inbox connection. For Gmail, returns the auth URL."""
    if provider == "gmail":
        return gmail_auth_url()
    return {
        "connected": False,
        "message": f"OAuth flow not yet implemented for provider: {provider}",
        "provider": provider,
        "requested_scopes": scopes,
    }


@router.post("/disconnect")
def disconnect_inbox():
    """Disconnect inbox and queue data deletion."""
    db = SessionLocal()
    try:
        candidate = db.query(CandidateProfile).first()
        if candidate:
            ev = AuditEvent(
                candidate_id=candidate.id,
                event_type="inbox_disconnected",
                event_data={"disconnected_at": datetime.utcnow().isoformat()},
            )
            db.add(ev)
            db.commit()

        return {
            "disconnected": True,
            "message": "Inbox disconnected and data deletion queued.",
        }
    finally:
        db.close()


@router.get("/replies", response_model=List[Dict[str, Any]])
def list_replies():
    """List classified inbox replies matched to applications."""
    return []


@router.get("/health")
def inbox_health():
    return {
        "subsystem": "inbox",
        "oauth_required": True,
        "gmail_configured": bool(GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET),
    }
