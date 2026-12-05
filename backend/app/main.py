"""
FastAPI application entry point — monolithic backend.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings as config_settings
from app.api import discovery, matching, resume, jobs, campaign, applications, email, followups, nudge, inbox, analytics, profile, review_queue, ats, evaluation, subsystems_api, portals_api, cv_api, documents_api, preparation_api, pipeline
from app.api import settings as settings_api
from app.api import config as config_api

app = FastAPI(
    title=config_settings.APP_NAME,
    version=config_settings.APP_VERSION,
    description="Assisted-execution job application workbench (monolith)",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API routers
app.include_router(discovery.router, prefix="/api/discovery", tags=["discovery"])
app.include_router(matching.router, prefix="/api/matching", tags=["matching"])
app.include_router(resume.router, prefix="/api/resume", tags=["resume"])
app.include_router(jobs.router, prefix="/api/jobs", tags=["jobs"])
app.include_router(review_queue.router, prefix="/api/review", tags=["review"])
app.include_router(ats.router, prefix="/api/ats", tags=["ats"])
app.include_router(evaluation.router, prefix="/api/evaluations", tags=["evaluation"])
app.include_router(campaign.router, prefix="/api/campaign", tags=["campaign"])
app.include_router(applications.router, prefix="/api/applications", tags=["applications"])
app.include_router(email.router, prefix="/api/email", tags=["email"])
app.include_router(followups.router, prefix="/api/followups", tags=["followups"])
app.include_router(nudge.router, prefix="/api/nudge", tags=["nudge"])
app.include_router(inbox.router, prefix="/api/inbox", tags=["inbox"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(profile.router, prefix="/api/profile", tags=["profile"])
app.include_router(settings_api.router, prefix="/api/settings", tags=["settings"])
app.include_router(config_api.router, prefix="/api/config", tags=["config"])
app.include_router(subsystems_api.router, prefix="/api/subsystems", tags=["subsystems"])
app.include_router(portals_api.router, prefix="/api/portals", tags=["portals"])
app.include_router(cv_api.router, prefix="/api/cv", tags=["cv"])
app.include_router(documents_api.router, prefix="/api/documents", tags=["documents"])
app.include_router(preparation_api.router, prefix="/api/preparation", tags=["preparation"])
app.include_router(pipeline.router, prefix="/api/pipeline", tags=["pipeline"])


@app.get("/health")
def health():
    return {"status": "ok", "app": config_settings.APP_NAME, "version": config_settings.APP_VERSION}


@app.get("/")
def root():
    return {"app": config_settings.APP_NAME, "version": config_settings.APP_VERSION, "docs": "/docs"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=config_settings.HOST,
        port=config_settings.PORT,
        reload=config_settings.DEBUG,
    )
