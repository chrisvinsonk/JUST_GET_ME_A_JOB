"""
API router aggregation module.
"""

from app.api import discovery, matching, resume, jobs, campaign, applications, email, followups, nudge, inbox, analytics, profile, review_queue, ats, evaluation
from app.api import settings as settings_api

__all__ = [
    "discovery", "matching", "resume", "jobs", "review_queue", "ats", "evaluation", "campaign", "applications",
    "email", "followups", "nudge", "inbox", "analytics", "profile", "settings",
]
