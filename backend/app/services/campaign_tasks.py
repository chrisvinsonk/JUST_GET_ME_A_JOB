"""
Celery tasks — campaign discovery queue, retries, backoff.
"""

from app.celery_app import celery_app


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def discover_jobs_for_campaign(self, campaign_id: str):
    """Discover jobs for a campaign using the discovery subsystem."""
    import subprocess, json, os, uuid
    from app.core.config import settings

    subprocess_dir = settings.SUBSYSTEMS_DIR
    node_bin = settings.NODE_BIN

    # Run scan via copied subsystem
    try:
        result = subprocess.run(
            [node_bin, "scan.mjs", "--dry-run"],
            cwd=os.path.join(subprocess_dir, "discovery"),
            capture_output=True,
            text=True,
            env={**os.environ, "CAREER_OPS_ROOT": os.path.join(subprocess_dir, "..")},
        )
        if result.returncode != 0:
            raise self.retry(exc=Exception(result.stderr))
        return {"campaign_id": campaign_id, "stdout": result.stdout[:500]}
    except self.MaxRetriesExceededError:
        return {"campaign_id": campaign_id, "error": "max retries exceeded"}


@celery_app.task
def health_check():
    return {"status": "ok"}
