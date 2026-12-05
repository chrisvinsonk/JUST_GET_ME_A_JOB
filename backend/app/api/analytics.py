"""
Analytics API — Replicating Career-Ops stats.mjs lifetime pipeline statistics,
funnel progression, fit quality distribution, weekly cadence, and pipeline Sankey metrics.

Delegates to the core's stats.mjs (the same calculator the CLI and Go dashboard use),
running it with CAREER_OPS_ROOT pointing at this project's data root so it reads
just-get-me-a-job's tracker files rather than career-ops'.
"""

from fastapi import APIRouter, HTTPException
from typing import Dict, Any, List
import subprocess
import os
import json
from app.core.config import settings

router = APIRouter()
NODE_BIN = settings.NODE_BIN
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def _stats_script() -> str | None:
    """Locate stats.mjs: CODE_ROOT if set, else the sibling career-ops checkout."""
    code_root = settings.CODE_ROOT.strip() if settings.CODE_ROOT else ""
    if code_root:
        candidate = os.path.join(code_root, "stats.mjs")
        if os.path.exists(candidate):
            return candidate
    # Fallback: sibling career-ops directory next to this project
    candidate = os.path.join(_PROJECT_ROOT, "..", "career-ops", "stats.mjs")
    if os.path.exists(candidate):
        return candidate
    return None


def _data_root() -> str:
    """Resolve the data root for CAREER_OPS_ROOT."""
    return settings.DATA_ROOT.strip() if settings.DATA_ROOT else _PROJECT_ROOT


@router.get("/lifetime", response_model=Dict[str, Any])
def lifetime_analytics():
    """Execute stats.mjs from Career-Ops to get exact lifetime pipeline metrics."""
    stats_script = _stats_script()
    if not stats_script:
        raise HTTPException(status_code=404, detail="stats.mjs not found — set CAREER_OPS_CODE_ROOT to the career-ops checkout")

    # CAREER_OPS_ROOT points stats.mjs at this project's data root (tracker, reports, etc.)
    # cwd is the career-ops checkout so stats.mjs finds its own lib/ dependencies.
    career_ops_dir = os.path.dirname(stats_script)
    cmd = [NODE_BIN, stats_script]
    env = dict(os.environ)
    env["CAREER_OPS_ROOT"] = _data_root()

    try:
        result = subprocess.run(cmd, cwd=career_ops_dir, capture_output=True, text=True, env=env, timeout=30)
        if result.returncode == 0 and result.stdout.strip():
            # stats.mjs prints JSON by default; slice from first brace in case of banners
            start = result.stdout.index("{")
            return json.loads(result.stdout[start:])
        else:
            raise HTTPException(status_code=500, detail=result.stderr or "Failed to execute stats.mjs")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/weekly", response_model=Dict[str, Any])
def weekly_analytics():
    return lifetime_analytics()


@router.get("/funnel", response_model=Dict[str, Any])
def funnel_analytics():
    data = lifetime_analytics()
    return data.get("funnel", {})