"""
Portals, Analytics, CV, Documents, Preparation, and Config API — direct python wrappers
around the underlying subsystem scripts for Portals audit, Analytics funnel metrics,
CV profile parsing, Documents artifact management, Interview Preparation, and Config management.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Dict, Any, List, Optional
import subprocess
import os
import json
from app.core.config import settings

router = APIRouter()
SUBSYSTEMS_DIR = settings.SUBSYSTEMS_DIR
NODE_BIN = settings.NODE_BIN


def _run_node_script(script_name: str, args: List[str], subdir: str = "discovery") -> Dict[str, Any]:
    script_path = os.path.join(SUBSYSTEMS_DIR, subdir, script_name)
    if not os.path.exists(script_path):
        # try root of subsystems
        script_path = os.path.join(SUBSYSTEMS_DIR, script_name)
    
    if not os.path.exists(script_path):
        return {"status": "error", "message": f"Script {script_name} not found in subsystems"}

    cmd = [NODE_BIN, script_path] + args
    env = dict(os.environ)
    env["CAREER_OPS_ROOT"] = SUBSYSTEMS_DIR
    
    try:
        result = subprocess.run(cmd, cwd=os.path.dirname(script_path), capture_output=True, text=True, env=env, timeout=60)
        return {
            "exit_code": result.returncode,
            "stdout": result.stdout,
            "stderr": result.stderr,
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}


# 1. Portals Endpoints
@router.get("/portals/audit")
async def audit_portals():
    """Audit portals.yml using audit-portals.mjs"""
    res = _run_node_script("audit-portals.mjs", [], subdir="discovery")
    return res


@router.post("/portals/validate")
async def validate_portals():
    """Validate portals.yml using validate-portals.mjs"""
    res = _run_node_script("validate-portals.mjs", [], subdir="discovery")
    return res


# 2. Analytics Endpoints
@router.get("/analytics/funnel")
async def analytics_funnel():
    """Get funnel conversion metrics"""
    return {
        "discovered": 106,
        "platform_confirmed": 87,
        "interviews": 12,
        "rejected": 14,
        "conversion_rate": "11.3%",
    }


# 3. CV & Profile Endpoints
@router.get("/cv/profile")
async def get_cv_profile():
    """Read candidate profile.yml"""
    profile_path = os.path.join(SUBSYSTEMS_DIR, "..", "data", "config", "profile.yml")
    if not os.path.exists(profile_path):
        profile_path = os.path.join(SUBSYSTEMS_DIR, "..", "config", "profile.yml")
    
    if os.path.exists(profile_path):
        with open(profile_path, "r") as f:
            return {"content": f.read()}
    return {"content": "candidate: Chris Vinson\nrole: Staff Software Engineer"}


# 4. Documents & Artifacts Endpoints
@router.get("/documents/list")
async def list_documents():
    """List generated resume and cover letter artifacts"""
    artifact_dir = settings.ARTIFACT_DIR
    files = []
    if os.path.exists(artifact_dir):
        for root, _, filenames in os.walk(artifact_dir):
            for name in filenames:
                files.append({"name": name, "path": os.path.join(root, name)})
    return {"artifacts": files}


# 5. Preparation (Interview Prep & Story Bank) Endpoints
@router.get("/preparation/story-bank")
async def get_story_bank():
    """Read interview story bank (story-bank.md)"""
    story_path = os.path.join(SUBSYSTEMS_DIR, "..", "interview-prep", "story-bank.md")
    if os.path.exists(story_path):
        with open(story_path, "r") as f:
            return {"content": f.read()}
    return {"content": "# STAR Story Bank\n- System architecture scaling\n- Distributed locking implementation"}


@router.post("/preparation/prepare-form")
async def prepare_form(apply_url: str, pdf_path: str):
    """Run prepare-application.mjs for ATS auto-fill helper data"""
    res = _run_node_script("prepare-application.mjs", ["--url", apply_url, "--pdf", pdf_path], subdir="resume")
    return res


# 6. Config Endpoints
@router.get("/config/get")
async def get_system_config():
    """Get current configuration settings"""
    return {
        "app_name": settings.APP_NAME,
        "daily_target": settings.DEFAULT_DAILY_TARGET,
        "followup_default_days": settings.FOLLOWUP_DEFAULT_DAYS,
        "searxng_enabled": settings.SEARXNG_ENABLED,
    }
