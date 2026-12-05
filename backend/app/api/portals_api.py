"""
Portals & Discovery Management API — replicating Career-Ops Portals UI and backend:
- Loading and saving portals.yml
- Running portal health checks (probing each company's careers_url / ATS board)
- Managing local SearXNG discovery streams and site filters
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Dict, Any, List, Optional
import subprocess
import os
import yaml
import httpx
import asyncio
from urllib.parse import urlparse
from app.core.config import settings

router = APIRouter()
NODE_BIN = settings.NODE_BIN
PORTALS_YAML_PATH = "/Users/chris/Documents/Workshop/job automation/just_get_me_a_job/data/portals.yml"

# Resolve SUBSYSTEMS_DIR to an absolute path: the .env may ship a relative
# "./subsystems" which resolves against the backend/ cwd, not the project root.
_SUBSYSTEMS_RAW = settings.SUBSYSTEMS_DIR or ""
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
if _SUBSYSTEMS_RAW and not os.path.isabs(_SUBSYSTEMS_RAW):
    SUBSYSTEMS_DIR = os.path.normpath(os.path.join(_PROJECT_ROOT, _SUBSYSTEMS_RAW))
else:
    SUBSYSTEMS_DIR = _SUBSYSTEMS_RAW or os.path.join(_PROJECT_ROOT, "subsystems")


def _host_of(url: str | None) -> str:
    if not url:
        return ""
    try:
        return urlparse(str(url)).hostname or ""
    except Exception:
        return ""


def _shape_company(c: Any) -> Dict[str, Any]:
    if not isinstance(c, dict):
        return {}
    name = c.get("name") or c.get("company") or ""
    return {
        "name": name,
        "enabled": c.get("enabled", True),
        "host": _host_of(c.get("careers_url") or c.get("api") or c.get("slug")),
    }


def _get_portals_data() -> Dict[str, Any]:
    path = PORTALS_YAML_PATH
    if not os.path.exists(path):
        return {"tracked_companies": [], "searxng": {"streams": []}, "search_queries": [], "job_boards": []}

    with open(path, "r") as f:
        try:
            data = yaml.safe_load(f) or {}
            raw_companies = data.get("tracked_companies", [])
            if not isinstance(raw_companies, list):
                raw_companies = []
            companies = [_shape_company(c) for c in raw_companies if isinstance(c, dict)]
            # Sort: enabled (scanned) companies first, then paused
            companies.sort(key=lambda c: not c.get("enabled", True))
            return {
                "tracked_companies": companies,
                "searxng": data.get("searxng", {"streams": []}) if isinstance(data.get("searxng"), dict) else {"streams": []},
                "job_boards": data.get("job_boards", []) if isinstance(data.get("job_boards"), list) else [],
                "search_queries": data.get("search_queries", []) if isinstance(data.get("search_queries"), list) else [],
            }
        except Exception as e:
            return {"error": str(e), "tracked_companies": [], "searxng": {"streams": []}, "search_queries": [], "job_boards": []}


def _save_portals_data(data: Dict[str, Any]):
    path = PORTALS_YAML_PATH
    with open(path, "w") as f:
        yaml.dump(data, f, sort_keys=False)


async def _probe_company(url: str | None) -> Dict[str, Any]:
    """Probe a single company's careers URL and classify it.

    Returns {status, detail} where status is one of:
      - 'live':   HTTP 200 with content (ATS board responds)
      - 'empty':  HTTP 200 but no job listings (live but empty board)
      - 'broken': HTTP 404/410/5xx or connection failure (dead link)
      - 'skipped': no URL to probe (no detectable ATS)
    """
    if not url:
        return {"status": "skipped", "detail": "no careers_url — no provider claims it"}

    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=10.0) as client:
            resp = await client.get(url, headers={"Accept": "text/html,application/json"})
            if resp.status_code == 200:
                # Check if the body looks like it has job listings
                text = resp.text or ""
                has_jobs = bool(
                    "job" in text.lower()
                    or "career" in text.lower()
                    or "position" in text.lower()
                    or "opening" in text.lower()
                    or "vacanc" in text.lower()
                    or "apply" in text.lower()
                )
                if has_jobs:
                    return {"status": "live", "detail": f"{urlparse(url).hostname} ({resp.status_code})"}
                return {"status": "empty", "detail": f"{urlparse(url).hostname} (live but empty)"}
            elif resp.status_code in (404, 410):
                return {"status": "broken", "detail": f"{urlparse(url).hostname} (slug gone — {resp.status_code})"}
            elif resp.status_code >= 500:
                return {"status": "broken", "detail": f"{urlparse(url).hostname} (server error — {resp.status_code})"}
            else:
                return {"status": "broken", "detail": f"{urlparse(url).hostname} ({resp.status_code})"}
    except httpx.ConnectError:
        return {"status": "broken", "detail": f"{urlparse(url).hostname} (connection refused)"}
    except httpx.TimeoutException:
        return {"status": "broken", "detail": f"{urlparse(url).hostname} (timed out)"}
    except Exception as e:
        return {"status": "broken", "detail": f"{urlparse(url).hostname} ({str(e)[:80]})"}


@router.get("/")
async def get_portals_config():
    """Get portals.yml configuration data (companies + streams)."""
    return _get_portals_data()


@router.post("/save")
async def save_portals_config(data: Dict[str, Any]):
    """Save portals.yml configuration data."""
    try:
        _save_portals_data(data)
        return {"status": "success", "message": "portals.yml updated successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/health-check")
async def run_portal_health_check():
    """Run portal health check: probe each tracked company's careers_url."""
    path = PORTALS_YAML_PATH
    if not os.path.exists(path):
        return {
            "status": "error",
            "message": "portals.yml not found — copy templates/portals.example.yml to portals.yml first",
        }

    try:
        with open(path, "r") as f:
            data = yaml.safe_load(f) or {}
    except Exception as e:
        return {"status": "error", "message": f"could not read portals.yml: {e}"}

    raw_companies = data.get("tracked_companies", [])
    if not isinstance(raw_companies, list):
        raw_companies = []

    companies = [_shape_company(c) for c in raw_companies if isinstance(c, dict)]
    companies.sort(key=lambda c: not c.get("enabled", True))

    # Probe each company's URL concurrently (bounded)
    results: List[Dict[str, Any]] = []
    semaphore = asyncio.Semaphore(8)

    async def probe_one(c: Dict[str, Any]):
        async with semaphore:
            # Use the original entry's careers_url for probing
            raw_entry = next(
                (e for e in raw_companies if isinstance(e, dict) and (e.get("name") or e.get("company")) == c["name"]),
                c,
            )
            url = raw_entry.get("careers_url") or raw_entry.get("api") or ""
            status_detail = await _probe_company(url)
            results.append({**c, "status": status_detail["status"], "detail": status_detail["detail"]})

    await asyncio.gather(*(probe_one(c) for c in companies))

    # Sort results: broken first, then empty, then live, then skipped
    order = {"broken": 0, "empty": 1, "live": 2, "skipped": 3}
    results.sort(key=lambda r: order.get(r["status"], 9))

    live = sum(1 for r in results if r["status"] == "live")
    empty = sum(1 for r in results if r["status"] == "empty")
    broken = sum(1 for r in results if r["status"] == "broken")
    skipped = sum(1 for r in results if r["status"] == "skipped")

    return {
        "available": True,
        "configured": True,
        "companies": results,
        "summary": f"{live} live, {empty} live-but-empty, {broken} broken, {skipped} skipped",
    }
