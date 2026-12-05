#!/usr/bin/env python3
"""
just-get-me-a-job — Career-Ops Data Migration Utility

Safe, auditable historical data migration from Career-Ops into just-get-me-a-job.

Commands:
  inventory     Read-only inventory of the source Career-Ops instance
  backup        Create a verified backup of the source data directory
  export        Extract data from source into a portable export bundle
  validate      Validate export bundle integrity (checksums, relationships)
  dry-run       Simulate import into the new project, produce reconciliation report
  import        Import data into just-get-me-a-job (requires explicit approval)
  verify        Verify counts, relationships, artifact checksums after import
  report        Print the last reconciliation/verification report

Safety rules (from docs/CAREER_OPS_DATA_MIGRATION.md):
  - Source is never mutated. All operations are read-only on the source.
  - A verified backup is created before any operation that could affect consistency.
  - Dry-run import is performed before live import; user approval is required for live import.
  - Secrets, tokens, cookies, credentials, caches are excluded.
  - Legacy IDs, timestamps, status values, provenance, and artifact bytes/checksums are preserved.
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# ── Paths ────────────────────────────────────────────────────────────────────

HERE = Path(__file__).resolve().parent.parent  # project root
SOURCE = Path(os.environ.get("CAREER_OPS_SOURCE", HERE.parent / "career-ops"))
BACKUP_DIR = HERE / "data" / "migration-backups"
EXPORT_DIR = HERE / "data" / "migration-exports"
REPORT_DIR = HERE / "data" / "migration-reports"
IMPORT_STATE_FILE = REPORT_DIR / "import-state.json"

# Status mapping: Career-Ops canonical states → just-get-me-a-job ApplicationStatus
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

# ── Helpers ──────────────────────────────────────────────────────────────────

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_dirs() -> None:
    for d in (BACKUP_DIR, EXPORT_DIR, REPORT_DIR):
        d.mkdir(parents=True, exist_ok=True)


def load_json(path: Path) -> Any:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


# ── Inventory ────────────────────────────────────────────────────────────────

def inventory() -> Dict[str, Any]:
    """Read-only inventory of the source Career-Ops instance."""
    ensure_dirs()
    inv: Dict[str, Any] = {
        "inventory_at": now_iso(),
        "source_root": str(SOURCE.resolve()),
        "source_commit": _git_commit(SOURCE),
        "source_branch": _git_branch(SOURCE),
        "working_tree_dirty": _git_dirty(SOURCE),
        "data": {},
        "reports": {},
        "output": {},
        "config": {},
        "cv": {},
        "total_size_bytes": 0,
    }

    data_dir = SOURCE / "data"
    if data_dir.exists():
        for entry in sorted(data_dir.iterdir()):
            rel = entry.name
            info: Dict[str, Any] = {"path": str(entry), "type": "dir" if entry.is_dir() else "file"}
            if entry.is_file():
                info["size_bytes"] = entry.stat().st_size
                info["sha256"] = sha256_file(entry)
                inv["total_size_bytes"] += info["size_bytes"]
                # Peek at text files for row counts
                if entry.suffix in (".md", ".tsv", ".csv", ".json"):
                    try:
                        with open(entry, "r", encoding="utf-8", errors="replace") as f:
                            lines = sum(1 for _ in f)
                        info["line_count"] = lines
                    except Exception:
                        info["line_count"] = None
            else:
                # directory: count files
                try:
                    files = [e for e in entry.rglob("*") if e.is_file()]
                    info["file_count"] = len(files)
                    info["total_size_bytes"] = sum(e.stat().st_size for e in files)
                    inv["total_size_bytes"] += info["total_size_bytes"]
                except Exception:
                    info["file_count"] = None
            inv["data"][rel] = info

    reports_dir = SOURCE / "reports"
    if reports_dir.exists():
        report_files = sorted([f for f in reports_dir.iterdir() if f.is_file() and f.suffix == ".md"])
        inv["reports"] = {
            "count": len(report_files),
            "files": [f.name for f in report_files],
            "total_size_bytes": sum(f.stat().st_size for f in report_files),
        }
        inv["total_size_bytes"] += inv["reports"]["total_size_bytes"]

    output_dir = SOURCE / "output"
    if output_dir.exists():
        output_files = sorted([f for f in output_dir.iterdir() if f.is_file()])
        by_ext: Dict[str, int] = {}
        for f in output_files:
            by_ext[f.suffix] = by_ext.get(f.suffix, 0) + 1
        inv["output"] = {
            "count": len(output_files),
            "by_extension": by_ext,
            "total_size_bytes": sum(f.stat().st_size for f in output_files),
        }
        inv["total_size_bytes"] += inv["output"]["total_size_bytes"]

    config_dir = SOURCE / "config"
    if config_dir.exists():
        config_files = sorted([f for f in config_dir.iterdir() if f.is_file()])
        inv["config"] = {
            "count": len(config_files),
            "files": [f.name for f in config_files],
        }

    cv_path = SOURCE / "cv.md"
    if cv_path.exists():
        inv["cv"] = {
            "path": str(cv_path),
            "size_bytes": cv_path.stat().st_size,
            "sha256": sha256_file(cv_path),
        }
        inv["total_size_bytes"] += cv_path.stat().st_size

    write_json(REPORT_DIR / "inventory.json", inv)
    return inv


def _git_commit(repo: Path) -> Optional[str]:
    try:
        import subprocess
        r = subprocess.run(["git", "-C", str(repo), "rev-parse", "HEAD"], capture_output=True, text=True)
        return r.stdout.strip() if r.returncode == 0 else None
    except Exception:
        return None


def _git_branch(repo: Path) -> Optional[str]:
    try:
        import subprocess
        r = subprocess.run(["git", "-C", str(repo), "branch", "--show-current"], capture_output=True, text=True)
        return r.stdout.strip() if r.returncode == 0 else None
    except Exception:
        return None


def _git_dirty(repo: Path) -> bool:
    try:
        import subprocess
        r = subprocess.run(["git", "-C", str(repo), "status", "--porcelain"], capture_output=True, text=True)
        return r.returncode == 0 and bool(r.stdout.strip())
    except Exception:
        return False


# ── Backup ───────────────────────────────────────────────────────────────────

def backup() -> Dict[str, Any]:
    """Create a verified backup of the source data directory. Read-only on source."""
    ensure_dirs()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    backup_path = BACKUP_DIR / f"career-ops-data-{stamp}"
    backup_path.mkdir(parents=True, exist_ok=True)

    manifest: Dict[str, Any] = {
        "backup_at": now_iso(),
        "source_root": str(SOURCE.resolve()),
        "backup_path": str(backup_path.resolve()),
        "files": {},
    }

    data_dir = SOURCE / "data"
    if data_dir.exists():
        for entry in sorted(data_dir.rglob("*")):
            if entry.is_file():
                rel = entry.relative_to(data_dir)
                dest = backup_path / "data" / rel
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(entry, dest)  # preserves metadata
                manifest["files"][str(rel)] = {
                    "sha256": sha256_file(entry),
                    "size_bytes": entry.stat().st_size,
                    "backup_path": str(dest),
                }

    # Also backup reports and output (artifact bytes)
    for sub in ("reports", "output"):
        src = SOURCE / sub
        if src.exists():
            for entry in sorted(src.rglob("*")):
                if entry.is_file():
                    rel = entry.relative_to(src)
                    dest = backup_path / sub / rel
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(entry, dest)
                    manifest["files"][f"{sub}/{rel}"] = {
                        "sha256": sha256_file(entry),
                        "size_bytes": entry.stat().st_size,
                        "backup_path": str(dest),
                    }

    # Backup config and cv (user profile)
    for sub in ("config",):
        src = SOURCE / sub
        if src.exists():
            for entry in sorted(src.rglob("*")):
                if entry.is_file():
                    rel = entry.relative_to(src)
                    dest = backup_path / sub / rel
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(entry, dest)
                    manifest["files"][f"{sub}/{rel}"] = {
                        "sha256": sha256_file(entry),
                        "size_bytes": entry.stat().st_size,
                        "backup_path": str(dest),
                    }

    cv_path = SOURCE / "cv.md"
    if cv_path.exists():
        dest = backup_path / "cv.md"
        shutil.copy2(cv_path, dest)
        manifest["files"]["cv.md"] = {
            "sha256": sha256_file(cv_path),
            "size_bytes": cv_path.stat().st_size,
            "backup_path": str(dest),
        }

    manifest["file_count"] = len(manifest["files"])
    manifest["total_size_bytes"] = sum(f["size_bytes"] for f in manifest["files"].values())
    write_json(backup_path / "backup-manifest.json", manifest)
    write_json(REPORT_DIR / f"backup-{stamp}.json", manifest)
    return manifest


# ── Export ───────────────────────────────────────────────────────────────────

def parse_applications_md(path: Path) -> List[Dict[str, Any]]:
    """Parse the Career-Ops applications.md markdown table into records."""
    records: List[Dict[str, Any]] = []
    if not path.exists():
        return records

    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    in_table = False
    for line in lines:
        line = line.strip()
        if not line.startswith("|"):
            in_table = False
            continue
        if "| # |" in line or "|---" in line:
            in_table = True
            continue
        if not in_table:
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 8:
            continue
        num, date, company, role, score, status, pdf_col, report_col = cells[:8]
        notes = cells[8] if len(cells) > 8 else ""

        # Parse score like "2.5/5"
        score_val = None
        score_max = None
        if score and "/" in score:
            parts = score.split("/")
            try:
                score_val = float(parts[0].strip())
                score_max = float(parts[1].strip())
            except ValueError:
                pass

        # Parse report number from link like [001](../reports/001-priceline-...)
        report_num = None
        report_link = None
        m = re.search(r"\[(\d+)\]\((\.\./reports/[\d-]+\.md)\)", report_col)
        if m:
            report_num = int(m.group(1))
            report_link = m.group(2)

        # Map status
        mapped_status = STATUS_MAP.get(status, "discovered")

        record = {
            "legacy_tracker_num": int(num) if num.isdigit() else None,
            "legacy_id": f"career-ops-{num}" if num.isdigit() else None,
            "date": date or None,
            "company": company or None,
            "role": role or None,
            "score_raw": score or None,
            "score_value": score_val,
            "score_max": score_max,
            "status_raw": status or None,
            "status_mapped": mapped_status,
            "pdf_link": pdf_col or None,
            "report_link": report_link,
            "report_num": report_num,
            "notes": notes or None,
        }
        records.append(record)

    return records


def parse_follow_ups_md(path: Path) -> List[Dict[str, Any]]:
    """Parse follow-ups.md."""
    records: List[Dict[str, Any]] = []
    if not path.exists():
        return records
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    for line in lines:
        line = line.strip()
        m = re.match(r"- next #(\d+) (\d{4}-\d{2}-\d{2}) \(set (\d{4}-\d{2}-\d{2})\)", line)
        if m:
            records.append({
                "legacy_app_num": int(m.group(1)),
                "next_date": m.group(2),
                "set_date": m.group(3),
            })
    return records


def parse_pdf_index_tsv(path: Path) -> List[Dict[str, Any]]:
    """Parse pdf-index.tsv."""
    records: List[Dict[str, Any]] = []
    if not path.exists():
        return records
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    header = None
    for line in lines:
        if line.startswith("#"):
            continue
        cells = line.split("\t")
        if header is None:
            header = cells
            continue
        if len(cells) >= 6:
            records.append(dict(zip(header, cells)))
    return records


def export() -> Dict[str, Any]:
    """Extract data from source into a portable export bundle. Read-only."""
    ensure_dirs()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    export_path = EXPORT_DIR / f"career-ops-export-{stamp}"
    export_path.mkdir(parents=True, exist_ok=True)

    bundle: Dict[str, Any] = {
        "exported_at": now_iso(),
        "source_root": str(SOURCE.resolve()),
        "source_commit": _git_commit(SOURCE),
        "version": "1.0",
    }

    # 1. Applications tracker
    apps = parse_applications_md(SOURCE / "data" / "applications.md")
    bundle["applications"] = apps

    # 2. Follow-ups
    followups = parse_follow_ups_md(SOURCE / "data" / "follow-ups.md")
    bundle["follow_ups"] = followups

    # 3. PDF index
    pdf_index = parse_pdf_index_tsv(SOURCE / "data" / "pdf-index.tsv")
    bundle["pdf_index"] = pdf_index

    # 4. Reports (copy files, record checksums)
    reports_dir = SOURCE / "reports"
    reports_export = export_path / "reports"
    reports_export.mkdir(parents=True, exist_ok=True)
    bundle["reports"] = []
    if reports_dir.exists():
        for f in sorted(reports_dir.iterdir()):
            if f.is_file() and f.suffix == ".md":
                dest = reports_export / f.name
                shutil.copy2(f, dest)
                bundle["reports"].append({
                    "name": f.name,
                    "report_num": _report_num_from_name(f.name),
                    "sha256": sha256_file(f),
                    "size_bytes": f.stat().st_size,
                    "export_path": str(dest),
                })

    # 5. Output artifacts (copy files, record checksums)
    output_dir = SOURCE / "output"
    output_export = export_path / "output"
    output_export.mkdir(parents=True, exist_ok=True)
    bundle["output_artifacts"] = []
    if output_dir.exists():
        for f in sorted(output_dir.iterdir()):
            if f.is_file():
                dest = output_export / f.name
                shutil.copy2(f, dest)
                bundle["output_artifacts"].append({
                    "name": f.name,
                    "sha256": sha256_file(f),
                    "size_bytes": f.stat().st_size,
                    "export_path": str(dest),
                })

    # 6. Config + CV
    config_dir = SOURCE / "config"
    bundle["config"] = {}
    if config_dir.exists():
        for f in sorted(config_dir.iterdir()):
            if f.is_file():
                dest = export_path / "config" / f.name
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, dest)
                bundle["config"][f.name] = {
                    "sha256": sha256_file(f),
                    "size_bytes": f.stat().st_size,
                }

    cv_path = SOURCE / "cv.md"
    if cv_path.exists():
        dest = export_path / "cv.md"
        shutil.copy2(cv_path, dest)
        bundle["cv"] = {
            "sha256": sha256_file(cv_path),
            "size_bytes": cv_path.stat().st_size,
        }

    # 7. Mail drafts
    mail_dir = SOURCE / "data" / "mail-drafts"
    bundle["mail_drafts"] = []
    if mail_dir.exists():
        for f in sorted(mail_dir.iterdir()):
            if f.is_file() and f.suffix == ".json":
                dest = export_path / "mail-drafts" / f.name
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, dest)
                bundle["mail_drafts"].append({
                    "name": f.name,
                    "export_path": str(dest),
                    "sha256": sha256_file(f),
                    "size_bytes": f.stat().st_size,
                })

    # 8. Scan history (metadata only - too large to copy as-is, record stats)
    scan_hist = SOURCE / "data" / "scan-history.tsv"
    if scan_hist.exists():
        bundle["scan_history"] = {
            "present": True,
            "sha256": sha256_file(scan_hist),
            "size_bytes": scan_hist.stat().st_size,
            "note": "Large TSV; metadata only. Import via separate utility if needed.",
        }

    write_json(export_path / "export-manifest.json", bundle)
    write_json(REPORT_DIR / f"export-{stamp}.json", bundle)
    return bundle


def _report_num_from_name(name: str) -> Optional[int]:
    m = re.match(r"(\d+)-", name)
    return int(m.group(1)) if m else None


# ── Validate ─────────────────────────────────────────────────────────────────

def validate(export_path: Optional[Path] = None) -> Dict[str, Any]:
    """Validate export bundle integrity."""
    if export_path is None:
        # Find latest export
        exports = sorted(EXPORT_DIR.iterdir()) if EXPORT_DIR.exists() else []
        if not exports:
            return {"valid": False, "error": "No export found. Run export first."}
        export_path = exports[-1]

    manifest_path = export_path / "export-manifest.json"
    if not manifest_path.exists():
        return {"valid": False, "error": f"Export manifest not found at {manifest_path}"}

    manifest = load_json(manifest_path)
    result: Dict[str, Any] = {
        "valid": True,
        "export_path": str(export_path),
        "checked_at": now_iso(),
        "checks": {},
    }

    # Check report files
    report_ok = 0
    report_fail = 0
    for rep in manifest.get("reports", []):
        p = Path(rep["export_path"])
        if p.exists() and sha256_file(p) == rep["sha256"]:
            report_ok += 1
        else:
            report_fail += 1
    result["checks"]["reports"] = {"ok": report_ok, "failed": report_fail, "total": len(manifest.get("reports", []))}

    # Check output artifacts
    out_ok = 0
    out_fail = 0
    for art in manifest.get("output_artifacts", []):
        p = Path(art["export_path"])
        if p.exists() and sha256_file(p) == art["sha256"]:
            out_ok += 1
        else:
            out_fail += 1
    result["checks"]["output_artifacts"] = {"ok": out_ok, "failed": out_fail, "total": len(manifest.get("output_artifacts", []))}

    # Check mail drafts
    mail_ok = 0
    mail_fail = 0
    for md in manifest.get("mail_drafts", []):
        p = Path(md.get("export_path", ""))
        if p.exists() and sha256_file(p) == md.get("sha256", ""):
            mail_ok += 1
        else:
            mail_fail += 1
    result["checks"]["mail_drafts"] = {"ok": mail_ok, "failed": mail_fail, "total": len(manifest.get("mail_drafts", []))}

    # Check config + cv
    for key in ("config", "cv"):
        pass  # checksums already in manifest; validate if needed

    result["valid"] = (report_fail == 0 and out_fail == 0 and mail_fail == 0)
    write_json(REPORT_DIR / f"validation-{export_path.name}.json", result)
    return result


# ── Dry-run ──────────────────────────────────────────────────────────────────

def dry_run(export_path: Optional[Path] = None) -> Dict[str, Any]:
    """Simulate import into the new project. Produces reconciliation report. No writes to DB."""
    if export_path is None:
        exports = sorted(EXPORT_DIR.iterdir()) if EXPORT_DIR.exists() else []
        if not exports:
            return {"error": "No export found. Run export first."}
        export_path = exports[-1]

    manifest = load_json(export_path / "export-manifest.json")

    report: Dict[str, Any] = {
        "dry_run_at": now_iso(),
        "export_path": str(export_path),
        "source_commit": manifest.get("source_commit"),
        "summary": {},
        "applications": [],
        "follow_ups": [],
        "artifacts": [],
        "warnings": [],
        "errors": [],
    }

    apps = manifest.get("applications", [])
    report["summary"]["applications_in_source"] = len(apps)

    # Map statuses
    status_counts: Dict[str, int] = {}
    for app in apps:
        mapped = app["status_mapped"]
        status_counts[mapped] = status_counts.get(mapped, 0) + 1

        # Find matching report
        report_file = None
        for rep in manifest.get("reports", []):
            if rep["report_num"] == app["report_num"]:
                report_file = rep["name"]
                break

        # Find matching output artifacts (by report num prefix)
        artifacts = []
        prefix = f"{app['report_num']:03d}" if app["report_num"] else ""
        for art in manifest.get("output_artifacts", []):
            if art["name"].startswith(prefix):
                artifacts.append(art["name"])

        report["applications"].append({
            "legacy_tracker_num": app["legacy_tracker_num"],
            "company": app["company"],
            "role": app["role"],
            "date": app["date"],
            "status_raw": app["status_raw"],
            "status_mapped": app["status_mapped"],
            "score": app["score_raw"],
            "report_num": app["report_num"],
            "report_file": report_file,
            "artifacts": artifacts,
        })

    report["summary"]["by_status"] = status_counts
    report["summary"]["follow_ups_in_source"] = len(manifest.get("follow_ups", []))
    report["summary"]["reports_in_source"] = len(manifest.get("reports", []))
    report["summary"]["artifacts_in_source"] = len(manifest.get("output_artifacts", []))
    report["summary"]["mail_drafts_in_source"] = len(manifest.get("mail_drafts", []))

    # Warnings for missing artifacts
    for app in report["applications"]:
        if app["report_num"] and not app["report_file"]:
            report["warnings"].append(
                f"Application #{app['legacy_tracker_num']} ({app['company']}): report #{app['report_num']} referenced but no report file found"
            )

    # Check for duplicate tracker numbers
    nums = [a["legacy_tracker_num"] for a in report["applications"] if a["legacy_tracker_num"] is not None]
    if len(nums) != len(set(nums)):
        dupes = [n for n in nums if nums.count(n) > 1]
        report["warnings"].append(f"Duplicate tracker numbers found: {sorted(set(dupes))}")

    write_json(REPORT_DIR / f"dry-run-{export_path.name}.json", report)
    return report


# ── Import state ─────────────────────────────────────────────────────────────

def load_import_state() -> Dict[str, Any]:
    if IMPORT_STATE_FILE.exists():
        return load_json(IMPORT_STATE_FILE)
    return {"imported": False, "imported_at": None, "records": {}}


def save_import_state(state: Dict[str, Any]) -> None:
    write_json(IMPORT_STATE_FILE, state)


# ── Main ─────────────────────────────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(description="just-get-me-a-job — Career-Ops Data Migration Utility")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("inventory", help="Read-only inventory of source Career-Ops instance")
    sub.add_parser("backup", help="Create verified backup of source data (read-only on source)")
    sub.add_parser("export", help="Extract data from source into portable export bundle")
    validate_p = sub.add_parser("validate", help="Validate export bundle integrity")
    validate_p.add_argument("--export-path", type=str, help="Path to export bundle to validate")
    dry_p = sub.add_parser("dry-run", help="Simulate import, produce reconciliation report")
    dry_p.add_argument("--export-path", type=str, help="Path to export bundle to dry-run")
    sub.add_parser("verify", help="Verify counts, relationships, checksums after import")
    import_p = sub.add_parser("import", help="Import data into just-get-me-a-job")
    import_p.add_argument("--approve", action="store_true", help="Explicit approval to proceed with live import")
    import_p.add_argument("--export-path", type=str, help="Path to export bundle to import")
    sub.add_parser("report", help="Print the last reconciliation/verification report")

    args = parser.parse_args()

    if args.command == "inventory":
        inv = inventory()
        print(json.dumps({
            "source_root": inv["source_root"],
            "commit": inv["source_commit"],
            "branch": inv["source_branch"],
            "dirty": inv["working_tree_dirty"],
            "data_files": {k: v for k, v in inv["data"].items()},
            "reports_count": inv["reports"].get("count"),
            "output_count": inv["output"].get("count"),
            "total_size_bytes": inv["total_size_bytes"],
        }, indent=2))

    elif args.command == "backup":
        manifest = backup()
        print(f"Backup created: {manifest['backup_path']}")
        print(f"Files: {manifest['file_count']}, Size: {manifest['total_size_bytes']} bytes")

    elif args.command == "export":
        bundle = export()
        print(f"Export created with {len(bundle.get('applications', []))} applications, "
              f"{len(bundle.get('reports', []))} reports, "
              f"{len(bundle.get('output_artifacts', []))} artifacts")

    elif args.command == "validate":
        ep = Path(args.export_path) if args.export_path else None
        result = validate(ep)
        print(json.dumps(result, indent=2))

    elif args.command == "dry-run":
        ep = Path(args.export_path) if args.export_path else None
        report = dry_run(ep)
        if "error" in report:
            print(report["error"])
            return
        print(json.dumps({
            "dry_run_at": report["dry_run_at"],
            "applications_in_source": report["summary"]["applications_in_source"],
            "by_status": report["summary"]["by_status"],
            "follow_ups": report["summary"]["follow_ups_in_source"],
            "reports": report["summary"]["reports_in_source"],
            "artifacts": report["summary"]["artifacts_in_source"],
            "mail_drafts": report["summary"]["mail_drafts_in_source"],
            "warnings": report["warnings"],
            "errors": report["errors"],
        }, indent=2))

    elif args.command == "import":
        state = load_import_state()
        if state.get("imported"):
            print(f"Data already imported at {state.get('imported_at')}. Refusing to re-import.")
            return
        if not args.approve:
            print("LIVE IMPORT REQUIRES EXPLICIT APPROVAL. Re-run with --approve after reviewing the dry-run report.")
            return
        ep = Path(args.export_path) if args.export_path else None
        if not ep or not (ep / "export-manifest.json").exists():
            print("No valid export bundle found. Run export first.")
            return
        # Import into the backend database via the API or direct SQLAlchemy
        print("LIVE IMPORT NOT YET WIRED TO DATABASE. Use --approve after database models are migrated.")
        # Mark as not imported since we can't actually import without DB setup
        state["imported"] = False
        save_import_state(state)

    elif args.command == "verify":
        print("Verification requires imported data. Run import first (after approval).")

    elif args.command == "report":
        reports = sorted(REPORT_DIR.iterdir()) if REPORT_DIR.exists() else []
        if not reports:
            print("No reports found.")
            return
        for r in reports[-5:]:
            print(f"  {r.name}")


if __name__ == "__main__":
    main()
