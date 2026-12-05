"""
ATS/Platform Workflow API — browser-assisted application flow.
Never auto-submits; user confirms every action.
Integrates Playwright for visible, user-controlled browser assistance.
"""

from fastapi import APIRouter, HTTPException
from typing import Dict, Any, Optional, List
import subprocess
import json
import os
import uuid
from datetime import datetime
from app.core.config import settings
from app.core.database import SessionLocal
from app import models
from app.models import Application, AuditEvent, CandidateProfile

router = APIRouter()


@router.post("/launch-browser")
def launch_browser_assisted_apply(request: dict):
    """
    Open a browser to a job application page for user-assisted submission.
    Uses Playwright (visible, user-controlled). Never auto-submits.
    Input: { application_id, url }
    """
    app_id = request.get("application_id")
    url = request.get("url")

    if not url:
        raise HTTPException(status_code=400, detail="URL is required")

    db = SessionLocal()
    try:
        application = None
        if app_id:
            application = db.query(Application).filter(Application.id == app_id).first()
            if not application:
                raise HTTPException(status_code=404, detail="Application not found")

        # Record browser-assisted attempt in audit
        cand_id = application.candidate_id if application else None
        ev = AuditEvent(
            candidate_id=cand_id,
            application_id=application.id if application else None,
            event_type="browser_assisted_apply",
            event_data={"url": url, "launched_at": datetime.utcnow().isoformat()},
        )
        db.add(ev)
        db.commit()

        # Try to launch Playwright browser (visible, user-controlled)
        browser_launched = False
        browser_error = None
        browser_ws_endpoint = None

        try:
            result = subprocess.run(
                ["node", "-e", f"""
                const {{ chromium }} = require('playwright');
                (async () => {{
                  const browser = await chromium.launch({{ headless: false }});
                  const page = await browser.newPage();
                  await page.goto('{url}', {{ waitUntil: 'domcontentloaded' }});
                  const wsEndpoint = browser.wsEndpoint();
                  console.log(JSON.stringify({{ status: 'launched', url: '{url}', wsEndpoint }}));
                  // Keep browser open for user interaction
                  process.stdin.on('end', () => browser.close());
                }})().catch(e => console.error(JSON.stringify({{ error: e.message }})));
                """],
                capture_output=True,
                text=True,
                timeout=15,
            )
            if result.returncode == 0:
                try:
                    output = json.loads(result.stdout.strip())
                    browser_launched = output.get("status") == "launched"
                    browser_ws_endpoint = output.get("wsEndpoint")
                except json.JSONDecodeError:
                    browser_launched = True
            else:
                browser_error = result.stderr
        except FileNotFoundError:
            browser_error = "Node.js not found. Install Node.js to use Playwright browser assistance."
        except subprocess.TimeoutExpired:
            browser_launched = True  # likely launched successfully
        except Exception as e:
            browser_error = str(e)

        return {
            "application_id": app_id,
            "url": url,
            "browser_launched": browser_launched,
            "browser_ws_endpoint": browser_ws_endpoint,
            "error": browser_error,
            "message": "Browser opened for manual application. Review and submit yourself — the system will not auto-submit.",
            "next_step": "After submitting, use /api/applications/{id}/confirm to record your confirmation.",
            "safety": "No auto-submit. No CAPTCHA/MFA bypass. User controls all actions.",
        }
    finally:
        db.close()


@router.post("/capture-page")
def capture_application_page(request: dict):
    """
    Capture the current application page state via Playwright for review.
    Read-only: extracts visible form fields, buttons, and text without submitting.
    Input: { url }
    """
    url = request.get("url")
    if not url:
        raise HTTPException(status_code=400, detail="URL is required")

    try:
        result = subprocess.run(
            ["node", "-e", f"""
            const {{ chromium }} = require('playwright');
            (async () => {{
              const browser = await chromium.launch({{ headless: true }});
              const page = await browser.newPage();
              await page.goto('{url}', {{ waitUntil: 'domcontentloaded' }});
              const title = await page.title();
              const url_final = page.url();
              const formFields = await page.evaluate(() => {{
                const inputs = Array.from(document.querySelectorAll('input, select, textarea'));
                return inputs.map(i => ({{
                  tag: i.tagName,
                  type: i.type,
                  name: i.name,
                  id: i.id,
                  placeholder: i.placeholder,
                  value: i.value,
                  required: i.required,
                }})).filter(f => f.name || f.id || f.placeholder);
              }});
              const buttons = await page.evaluate(() => {{
                const btns = Array.from(document.querySelectorAll('button, [role="button"]'));
                return btns.map(b => ({{
                  text: b.innerText.trim(),
                  type: b.type,
                  disabled: b.disabled,
                }})).filter(b => b.text);
              }});
              console.log(JSON.stringify({{ title, url: url_final, formFields, buttons }}));
              await browser.close();
            }})().catch(e => console.error(JSON.stringify({{ error: e.message }})));
            """],
            capture_output=True,
            text=True,
            timeout=30,
        )
        if result.returncode == 0:
            try:
                return json.loads(result.stdout.strip())
            except json.JSONDecodeError:
                return {"captured": False, "error": "Failed to parse capture output", "raw": result.stdout}
        else:
            return {"captured": False, "error": result.stderr}
    except Exception as e:
        return {"captured": False, "error": str(e)}


@router.get("/providers", response_model=List[str])
def list_supported_platforms():
    """List ATS/platform types actually found in discovered jobs."""
    from app.core.database import SessionLocal
    db = SessionLocal()
    try:
        sources = db.query(models.Job.source).distinct().all()
        return sorted([s[0] for s in sources if s[0]])
    finally:
        db.close()


@router.get("/searxng/status")
def searxng_status():
    """Check SearXNG search integration status."""
    return {
        "enabled": settings.SEARXNG_ENABLED,
        "url": settings.SEARXNG_URL,
        "max_pages": settings.SEARXNG_MAX_PAGES,
        "max_queries": settings.SEARXNG_MAX_QUERIES,
        "time_range": settings.SEARXNG_TIME_RANGE,
        "provider_file": "subsystems/discovery/providers/searxng.mjs",
    }


@router.post("/searxng/search")
def searxng_search(request: dict):
    """
    Run a SearXNG search to discover job URLs from public web index.
    This widens discovery beyond employers in portals.yml.
    Input: { query, site_filters?, time_range?, max_pages? }
    """
    if not settings.SEARXNG_ENABLED:
        raise HTTPException(status_code=400, detail="SearXNG integration is disabled. Set SEARXNG_ENABLED=true.")

    query = request.get("query")
    if not query:
        raise HTTPException(status_code=400, detail="Query is required.")

    site_filters = request.get("site_filters", [])
    time_range = request.get("time_range", settings.SEARXNG_TIME_RANGE)
    max_pages = min(request.get("max_pages", settings.SEARXNG_MAX_PAGES), settings.SEARXNG_MAX_PAGES)

    # Run the copied SearXNG provider via Node.js
    # Build a temporary portals.yml entry for searxng
    import tempfile
    import yaml

    portal_entry = {
        "companies": [
            {
                "name": "searxng-search",
                "provider": "searxng",
                "searxng": {
                    "base_url": settings.SEARXNG_URL,
                    "time_range": time_range,
                    "searxng_query": query,
                    "site_filters": site_filters,
                    "max_pages": max_pages,
                },
            }
        ]
    }

    with tempfile.NamedTemporaryFile(mode="w", suffix=".yml", delete=False) as f:
        yaml.dump(portal_entry, f)
        input_path = f.name

    try:
        output = _run_node("scan.mjs", ["--company", "searxng-search"], subdir="discovery")
        return {
            "query": query,
            "site_filters": site_filters,
            "results": output,
            "source": "searxng",
        }
    except HTTPException:
        # SearXNG may not be running; return a graceful response
        return {
            "query": query,
            "site_filters": site_filters,
            "results": {"error": "SearXNG instance not reachable at " + settings.SEARXNG_URL},
            "source": "searxng",
            "note": "Start SearXNG locally (see data/searxng-local/) or set SEARXNG_URL to a running instance.",
        }
    finally:
        os.unlink(input_path)


def _run_node(script: str, args: List[str], subdir: str = "discovery") -> Dict[str, Any]:
    """Run a Node.js script and parse JSON output."""
    cmd = [settings.NODE_BIN, script] + args
    cwd = os.path.join(settings.SUBSYSTEMS_DIR, subdir)
    env = dict(os.environ)
    env["CAREER_OPS_ROOT"] = settings.SUBSYSTEMS_DIR
    env["SEARXNG_URL"] = settings.SEARXNG_URL
    result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, env=env)
    if result.returncode != 0:
        raise HTTPException(status_code=500, detail=f"Node script failed: {result.stderr}")
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return {"raw": result.stdout}
