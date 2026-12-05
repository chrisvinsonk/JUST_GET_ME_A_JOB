#!/usr/bin/env python3
"""
just-get-me-a-job — Live import of Career-Ops historical data.

Reads the export bundle produced by `scripts/migrate.py export` and writes
into the local SQLite database (backend/data/jobwork.db). PostgreSQL can be
switched in later via DATABASE_URL + docker-compose.

Safety:
  - Reads only from the export bundle (source Career-Ops is never touched).
  - Requires --approve flag (dry-run must have been reviewed first).
  - Records all migration events in the audit trail.
  - Preserves legacy IDs, timestamps, statuses, provenance, artifact checksums.
"""

import hashlib
import json
import os
import re
import shutil
import sys
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Optional

# Add backend to path so we can import models
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from app.core.database import engine, SessionLocal, Base
from app import models
from app.models import JobSource

# ── Paths ────────────────────────────────────────────────────────────────────

HERE = Path(__file__).resolve().parent.parent
EXPORT_DIR = HERE / "data" / "migration-exports"
ARTIFACT_DIR = HERE / "data" / "artifacts"
REPORT_DIR = HERE / "data" / "migration-reports"
IMPORT_STATE_FILE = REPORT_DIR / "import-state.json"

STATUS_MAP = {
    "Evaluated": "discovered",
    "Speculative": "discovered",
    "Applied": "platform_confirmed",
    "Responded": "reply_received",
    "Assessment": "interview",
    "Interview": "interview",
    "Offer": "platform_confirmed",
    "Hired": "platform_confirmed",
    "Rejected": "rejected",
    "Discarded": "withdrawn",
    "SKIP": "withdrawn",
}

CHANNEL_MAP = {
    "platform": "platform",
    "email": "email",
}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_json(path: Path) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def parse_score_0_100(score_raw: Optional[str]) -> Optional[Decimal]:
    """Convert Career-Ops score like '2.5/5' to 0-100 scale."""
    if not score_raw or "/" not in score_raw:
        return None
    try:
        parts = score_raw.split("/")
        val = float(parts[0].strip())
        max_val = float(parts[1].strip())
        if max_val == 0:
            return None
        return Decimal(str(round((val / max_val) * 100, 2)))
    except (ValueError, ZeroDivisionError):
        return None


def parse_date_iso(date_str: Optional[str]) -> Optional[str]:
    """Career-Ops dates are already ISO (YYYY-MM-DD). Return as-is or None."""
    if not date_str:
        return None
    return date_str


def _report_num_from_name(name: str) -> Optional[int]:
    m = re.match(r"(\d+)-", name)
    return int(m.group(1)) if m else None


def init_db() -> None:
    """Create all tables."""
    Base.metadata.create_all(bind=engine)


def import_data(export_path: Path, approve: bool = False) -> dict:
    """Perform the live import. Returns a summary report."""
    if not approve:
        return {"error": "LIVE IMPORT REQUIRES EXPLICIT APPROVAL. Re-run with --approve."}

    state_file = REPORT_DIR / "import-state.json"
    if state_file.exists():
        state = load_json(state_file)
        if state.get("imported"):
            return {"error": f"Data already imported at {state.get('imported_at')}. Refusing to re-import."}

    manifest = load_json(export_path / "export-manifest.json")

    report: dict = {
        "imported_at": now_iso(),
        "export_path": str(export_path),
        "source_commit": manifest.get("source_commit"),
        "summary": {},
        "details": {},
        "warnings": [],
        "errors": [],
    }

    db = SessionLocal()
    try:
        # ── 1. Candidate profile from cv.md + config/profile.yml ──
        candidate = _import_candidate(db, manifest, report, export_path)

        # ── 2. User settings ──
        settings = _import_settings(db, candidate, report)

        # ── 3. Campaign (one default campaign for all historical apps) ──
        campaign = _import_campaign(db, candidate, settings, report)

        # ── 4. Jobs + Applications ──
        apps_result = _import_applications(db, campaign, candidate, manifest, report)

        # ── 5. Follow-ups ──
        fu_result = _import_follow_ups(db, apps_result, manifest, report)

        # ── 6. Mail drafts ──
        md_result = _import_mail_drafts(db, apps_result, manifest, report)

        # ── 7. Artifacts (copy files + checksums) ──
        art_result = _import_artifacts(db, apps_result, manifest, report)

        # ── Commit ──
        db.commit()

        # ── Summary ──
        report["summary"] = {
            "candidate_id": str(candidate.id),
            "campaign_id": str(campaign.id),
            "applications_imported": apps_result["count"],
            "jobs_created": apps_result["jobs_created"],
            "follow_ups_imported": fu_result["count"],
            "mail_drafts_imported": md_result["count"],
            "artifacts_imported": art_result["count"],
            "reports_copied": len(manifest.get("reports", [])),
            "by_status": apps_result["by_status"],
        }

        # Mark import complete
        state = {
            "imported": True,
            "imported_at": now_iso(),
            "export_path": str(export_path),
            "source_commit": manifest.get("source_commit"),
            "summary": report["summary"],
        }
        write_json(state_file, state)
        report["import_state"] = state

    except Exception as e:
        db.rollback()
        report["errors"] = [str(e)]
        raise
    finally:
        db.close()

    return report


# ── Sub-imports ──────────────────────────────────────────────────────────────

def _import_candidate(db, manifest: dict, report: dict, export_path: Path) -> models.CandidateProfile:
    """Create candidate profile from Career-Ops cv.md + config/profile.yml."""
    # Read cv.md from export bundle
    cv_path = None
    for p in export_path.rglob("cv.md"):
        cv_path = p
        break

    cv_text = None
    if cv_path and cv_path.exists():
        cv_text = cv_path.read_text(encoding="utf-8", errors="replace")

    # Read profile.yml
    profile_data = None
    for p in export_path.rglob("profile.yml"):
        try:
            import yaml
            profile_data = yaml.safe_load(p.read_text(encoding="utf-8"))
        except Exception:
            profile_data = None
        break

    # Extract candidate facts
    full_name = "Chris Vinson Kunnankada"
    email = "chrisvinsonk@gmail.com"
    phone = "+91 7483188218"
    location = "Mumbai, India"
    work_authorization = "India (no sponsorship outside India)"
    summary = None

    if profile_data and "candidate" in profile_data:
        c = profile_data["candidate"]
        full_name = c.get("full_name", full_name)
        email = c.get("email", email)
        phone = c.get("phone", phone)
        location = c.get("location", location)

    if cv_text:
        # Extract professional summary from cv.md
        m = re.search(r"## Professional Summary\n\n(.+?)\n\n## ", cv_text, re.DOTALL)
        if m:
            summary = m.group(1).strip()[:2000]

    cv_facts = {
        "source": "career-ops",
        "source_commit": manifest.get("source_commit"),
        "years_of_experience": (profile_data or {}).get("candidate", {}).get("years_of_experience", 2),
        "compensation_target": (profile_data or {}).get("compensation", {}).get("target_range", "15 LPA"),
        "compensation_currency": (profile_data or {}).get("compensation", {}).get("currency", "INR"),
        "location_flexibility": (profile_data or {}).get("compensation", {}).get("location_flexibility", ""),
        "cv_text_length": len(cv_text) if cv_text else 0,
    }

    candidate = models.CandidateProfile(
        full_name=full_name,
        email=email,
        phone=phone,
        location=location,
        work_authorization=work_authorization,
        summary=summary,
        cv_facts=cv_facts,
    )
    db.add(candidate)
    db.flush()

    # Audit event
    ev = models.AuditEvent(
        candidate_id=candidate.id,
        event_type="candidate_imported",
        event_data={"source": "career-ops", "profile_keys": list(profile_data.keys()) if profile_data else []},
    )
    db.add(ev)
    db.flush()

    report["details"]["candidate"] = {
        "id": str(candidate.id),
        "full_name": full_name,
        "email": email,
        "location": location,
    }
    return candidate


def _find_export_root() -> Path:
    """Find the latest export directory."""
    exports = sorted(EXPORT_DIR.iterdir()) if EXPORT_DIR.exists() else []
    if not exports:
        raise FileNotFoundError("No export directory found")
    return exports[-1]


def _import_settings(db, candidate, report) -> models.UserSettings:
    settings = models.UserSettings(
        candidate_id=candidate.id,
        daily_target=50,
        followup_default_days=5,
        email_integration_enabled=False,
        oauth_provider=None,
    )
    db.add(settings)
    db.flush()
    return settings


def _import_campaign(db, candidate, settings, report) -> models.Campaign:
    campaign = models.Campaign(
        candidate_id=candidate.id,
        name="Historical Career-Ops Applications (imported)",
        daily_target=settings.daily_target,
        filters={"source": "career-ops-migration", "imported": True},
        time_window="2026-11-27 to 2026-12-02",
        status="completed",
        jobs_discovered=0,
        jobs_unique=0,
        jobs_scored=0,
        packets_prepared=0,
        awaiting_review=0,
        platform_submitted=0,
        email_submitted=0,
    )
    db.add(campaign)
    db.flush()

    report["details"]["campaign"] = {
        "id": str(campaign.id),
        "name": campaign.name,
        "status": campaign.status,
    }
    return campaign


def _import_applications(db, campaign, candidate, manifest: dict, report: dict) -> dict:
    apps = manifest.get("applications", [])
    count = 0
    jobs_created = 0
    by_status: dict = {}
    app_map: dict = {}  # legacy_tracker_num -> application id

    # Build lookup: report_num -> report file path
    report_files = {r["report_num"]: r for r in manifest.get("reports", [])}

    # Build lookup: artifact prefix -> artifact files
    artifacts_by_prefix: dict = {}
    for art in manifest.get("output_artifacts", []):
        name = art["name"]
        m = re.match(r"(\d{3})", name)
        if m:
            prefix = m.group(1)
            artifacts_by_prefix.setdefault(prefix, []).append(art)

    for app in apps:
        legacy_num = app.get("legacy_tracker_num")
        company = app.get("company", "Unknown")
        role = app.get("role", "Unknown Role")
        date_str = app.get("date")
        status_raw = app.get("status_raw", "Applied")
        status_mapped = app.get("status_mapped", "discovered")
        score_raw = app.get("score_raw")
        report_num = app.get("report_num")
        notes = app.get("notes", "")

        # Skip rows with no meaningful data
        if not company or company == "Unknown":
            report["warnings"].append(f"Application #{legacy_num}: missing company, skipping")
            continue

        # Create or find job (by company + title)
        job = db.query(models.Job).filter(
            models.Job.company == company,
            models.Job.title == role,
        ).first()

        if not job:
            # Try to find canonical URL from report or notes
            canonical_url = None
            ats_req_id = None
            source = "other"

            # Look at report content for URL
            if report_num and report_num in report_files:
                rep_info = report_files[report_num]
                rep_path = Path(rep_info["export_path"])
                if rep_path.exists():
                    try:
                        text = rep_path.read_text(encoding="utf-8", errors="replace")
                        url_m = re.search(r"\*\*URL:\*\*\s*(\S+)", text)
                        if url_m:
                            canonical_url = url_m.group(1)
                        ats_m = re.search(r"(?:job id|req|requisition)[:\s]+([A-Za-z0-9\-]+)", text, re.IGNORECASE)
                        if ats_m:
                            ats_req_id = ats_m.group(1)
                    except Exception:
                        pass

            if not canonical_url:
                canonical_url = f"https://career-ops.local/imported/{legacy_num}"

            job = models.Job(
                legacy_id=f"career-ops-{legacy_num}" if legacy_num else None,
                canonical_url=canonical_url,
                ats_requisition_id=ats_req_id,
                title=role,
                company=company,
                location=None,
                description=notes[:2000] if notes else None,
                raw_data={
                    "source": "career-ops",
                    "legacy_tracker_num": legacy_num,
                    "report_num": report_num,
                    "raw_notes": notes,
                },
                source=JobSource.OTHER,
                source_url=canonical_url,
                is_duplicate=False,
            )
            db.add(job)
            db.flush()
            jobs_created += 1

        # Create application
        channel = "email" if "email" in (notes or "").lower() else "platform"
        match_score = parse_score_0_100(score_raw)

        # Determine applied_at
        applied_at = None
        confirmed = False
        if status_mapped == "platform_confirmed":
            applied_at = parse_date_iso(date_str)
            confirmed = True

        application = models.Application(
            campaign_id=campaign.id,
            job_id=job.id,
            candidate_id=candidate.id,
            status=models.ApplicationStatus(status_mapped),
            channel=channel,
            applied_at=datetime.fromisoformat(applied_at) if applied_at else None,
            confirmed_by_user=confirmed,
            confirmation_notes=notes[:1000] if notes else None,
            application_url=None,
            match_score=match_score,
        )
        db.add(application)
        db.flush()

        # Link report as audit provenance
        if report_num:
            ev = models.AuditEvent(
                candidate_id=candidate.id,
                application_id=application.id,
                event_type="report_linked",
                event_data={"report_num": report_num, "source": "career-ops"},
            )
            db.add(ev)

        # Link artifacts to this application (resume + cover letter)
        prefix = f"{report_num:03d}" if report_num else ""
        related_arts = artifacts_by_prefix.get(prefix, [])
        resume_artifact_id = None
        cover_letter_id = None
        for art in related_arts:
            # We'll create ResumeArtifact records in _import_artifacts
            pass

        app_map[legacy_num] = str(application.id)
        count += 1
        by_status[status_mapped] = by_status.get(status_mapped, 0) + 1

    report["details"]["applications"] = {
        "count": count,
        "jobs_created": jobs_created,
        "by_status": by_status,
    }
    return {"count": count, "jobs_created": jobs_created, "by_status": by_status, "app_map": app_map}


def _import_follow_ups(db, apps_result: dict, manifest: dict, report: dict) -> dict:
    followups = manifest.get("follow_ups", [])
    count = 0

    # Build app lookup by legacy tracker num
    # We need to map follow-up appNum to application id
    # The follow-ups reference tracker # (e.g. next #2)
    apps = db.query(models.Application).all()
    app_by_legacy: dict = {}
    for a in apps:
        if a.job and a.job.legacy_id:
            # Extract number from legacy_id like "career-ops-5"
            m = re.search(r"(\d+)$", a.job.legacy_id)
            if m:
                app_by_legacy[int(m.group(1))] = a.id

    for fu in followups:
        app_num = fu.get("legacy_app_num")
        next_date = fu.get("next_date")
        set_date = fu.get("set_date")

        app_id = app_by_legacy.get(app_num)
        if not app_id:
            report["warnings"].append(f"Follow-up for app #{app_num}: no matching application found")
            continue

        # Check if a follow-up already exists for this app
        existing = db.query(models.FollowUp).filter(models.FollowUp.application_id == app_id).first()
        if existing:
            continue

        scheduled = None
        if next_date:
            try:
                scheduled = datetime.fromisoformat(next_date + "T09:00:00+00:00")
            except ValueError:
                scheduled = None

        follow_up = models.FollowUp(
            application_id=app_id,
            scheduled_date=scheduled,
            draft_body=f"Follow-up for application #{app_num} (imported from Career-Ops, set {set_date or 'unknown'})",
            status="draft",
        )
        db.add(follow_up)
        db.flush()
        count += 1

    report["details"]["follow_ups"] = {"count": count}
    return {"count": count}


def _import_mail_drafts(db, apps_result: dict, manifest: dict, report: dict) -> dict:
    mail_drafts = manifest.get("mail_drafts", [])
    count = 0

    apps = db.query(models.Application).all()
    app_by_legacy: dict = {}
    for a in apps:
        if a.job and a.job.legacy_id:
            m = re.search(r"(\d+)$", a.job.legacy_id)
            if m:
                app_by_legacy[int(m.group(1))] = a.id

    for md in mail_drafts:
        name = md.get("name", "")
        # Extract report number from mail draft name like "008-draft.json"
        m = re.match(r"(\d{3})-", name)
        report_num = int(m.group(1)) if m else None

        # Find application by report number
        app_id = None
        for a in apps:
            if a.job and a.job.legacy_id:
                num_m = re.search(r"(\d+)$", a.job.legacy_id)
                if num_m and int(num_m.group(1)) == report_num:
                    app_id = a.id
                    break

        if not app_id:
            report["warnings"].append(f"Mail draft {name}: no matching application (report #{report_num})")
            continue

        # Read draft content
        draft_path = Path(md["export_path"])
        subject = "Application follow-up"
        body = ""
        recipient = None
        if draft_path.exists():
            try:
                data = json.loads(draft_path.read_text(encoding="utf-8", errors="replace"))
                subject = data.get("subject", subject)
                body = data.get("body", body)
                recipient = data.get("to") or data.get("recipient")
            except Exception:
                body = draft_path.read_text(encoding="utf-8", errors="replace")[:2000]

        if not recipient:
            report["warnings"].append(f"Mail draft {name}: no recipient found, skipping")
            continue

        # Check for existing
        existing = db.query(models.EmailDraft).filter(models.EmailDraft.application_id == app_id).first()
        if existing:
            continue

        draft = models.EmailDraft(
            application_id=app_id,
            recipient=recipient,
            subject=subject,
            body=body,
            provider="local_draft",
            status="draft",
        )
        db.add(draft)
        db.flush()
        count += 1

    report["details"]["mail_drafts"] = {"count": count}
    return {"count": count}


def _import_artifacts(db, apps_result: dict, manifest: dict, report: dict) -> dict:
    """Copy output artifacts to the new artifact directory and create ResumeArtifact records."""
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    count = 0

    apps = db.query(models.Application).all()
    app_by_legacy: dict = {}
    for a in apps:
        if a.job and a.job.legacy_id:
            m = re.search(r"(\d+)$", a.job.legacy_id)
            if m:
                app_by_legacy[int(m.group(1))] = a

    # Map report_num -> application
    report_to_app: dict = {}
    for a in apps:
        # Find the report_num from audit events
        evs = db.query(models.AuditEvent).filter(
            models.AuditEvent.application_id == a.id,
            models.AuditEvent.event_type == "report_linked",
        ).all()
        for ev in evs:
            rn = ev.event_data.get("report_num") if ev.event_data else None
            if rn:
                report_to_app[rn] = a.id

    for art in manifest.get("output_artifacts", []):
        name = art["name"]
        # Skip hidden/system files
        if name.startswith("."):
            continue
        src = Path(art["export_path"])
        if not src.exists():
            report["warnings"].append(f"Artifact {name}: source file not found")
            continue

        # Determine file type
        ext = src.suffix.lower()
        file_type = "pdf" if ext == ".pdf" else ("html" if ext == ".html" else ("json" if ext == ".json" else "other"))

        # Copy to artifact dir
        dest = ARTIFACT_DIR / name
        if not dest.exists():
            shutil.copy2(src, dest)

        checksum = sha256_file(dest)

        # Find which application this belongs to (by report number prefix)
        m = re.match(r"(\d{3})", name)
        app_id = None
        candidate_id = None
        if m:
            report_num = int(m.group(1))
            app_id = report_to_app.get(report_num)

        # Find candidate from any application
        if app_id:
            app = db.query(models.Application).filter(models.Application.id == app_id).first()
            if app:
                candidate_id = app.candidate_id

        artifact = models.ResumeArtifact(
            candidate_id=candidate_id,
            job_id=None,
            version=1,
            checksum=checksum,
            file_path=str(dest),
            file_type=file_type,
            is_tailored=(file_type in ("pdf", "html")),
        )
        db.add(artifact)
        db.flush()
        count += 1

        # Link artifact to application if it's a CV/cover letter for that app
        if app_id and file_type in ("pdf", "html"):
            app = db.query(models.Application).filter(models.Application.id == app_id).first()
            if app and app.resume_artifact_id is None:
                app.resume_artifact_id = artifact.id

    report["details"]["artifacts"] = {"count": count}
    return {"count": count}


# ── Verify ───────────────────────────────────────────────────────────────────

def verify_import() -> dict:
    """Verify counts, relationships, checksums after import."""
    db = SessionLocal()
    try:
        result = {
            "verified_at": now_iso(),
            "checks": {},
        }

        candidates = db.query(models.CandidateProfile).count()
        campaigns = db.query(models.Campaign).count()
        jobs = db.query(models.Job).count()
        applications = db.query(models.Application).count()
        artifacts = db.query(models.ResumeArtifact).count()
        followups = db.query(models.FollowUp).count()
        mail_drafts = db.query(models.EmailDraft).count()
        audit_events = db.query(models.AuditEvent).count()

        result["checks"] = {
            "candidates": candidates,
            "campaigns": campaigns,
            "jobs": jobs,
            "applications": applications,
            "artifacts": artifacts,
            "follow_ups": followups,
            "mail_drafts": mail_drafts,
            "audit_events": audit_events,
        }

        # Verify artifact checksums
        checksum_ok = 0
        checksum_fail = 0
        for art in db.query(models.ResumeArtifact).all():
            p = Path(art.file_path)
            if p.exists() and sha256_file(p) == art.checksum:
                checksum_ok += 1
            else:
                checksum_fail += 1
        result["checks"]["artifact_checksums_ok"] = checksum_ok
        result["checks"]["artifact_checksums_fail"] = checksum_fail

        # Verify no duplicate job-candidate pairs
        from sqlalchemy import func
        dupes = db.query(models.Application.job_id, models.Application.candidate_id, func.count(models.Application.id)).group_by(
            models.Application.job_id, models.Application.candidate_id
        ).having(func.count(models.Application.id) > 1).all()
        result["checks"]["duplicate_applications"] = len(dupes)

        return result
    finally:
        db.close()


# ── Main ─────────────────────────────────────────────────────────────────────

def main() -> None:
    import argparse
    parser = argparse.ArgumentParser(description="just-get-me-a-job — Live Career-Ops data import")
    parser.add_argument("--approve", action="store_true", help="Explicit approval to proceed with live import")
    parser.add_argument("--export-path", type=str, help="Path to export bundle to import")
    parser.add_argument("--verify", action="store_true", help="Verify import after completion")
    args = parser.parse_args()

    # Find export path
    export_path = None
    if args.export_path:
        export_path = Path(args.export_path)
    elif EXPORT_DIR.exists():
        exports = sorted(EXPORT_DIR.iterdir())
        if exports:
            export_path = exports[-1]

    if not export_path or not (export_path / "export-manifest.json").exists():
        print("ERROR: No valid export bundle found. Run `scripts/migrate.py export` first.")
        sys.exit(1)

    # Init DB
    init_db()
    print(f"Database initialized at {engine.url}")

    # Import
    result = import_data(export_path, approve=args.approve)

    if "error" in result:
        print(f"ERROR: {result['error']}")
        sys.exit(1)

    print("\n=== IMPORT COMPLETE ===")
    print(json.dumps(result["summary"], indent=2))

    if args.verify:
        v = verify_import()
        print("\n=== VERIFICATION ===")
        print(json.dumps(v, indent=2))

    print(f"\nImport state saved to: {REPORT_DIR / 'import-state.json'}")


if __name__ == "__main__":
    main()
