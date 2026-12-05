# Historical Data Migration Plan

## Objective

Move the user's existing history into the new **just get me a job** project so the new app starts with historical context, especially jobs previously applied to, their application status, dates, match scores, associated resumes, recruiter/contact information, notes, and communication history.

This is a first-class project requirement, not an optional convenience.

## Critical migration safety

- The source instance is the system of record until migration is validated and accepted.
- Do not delete, modify, reset, compact destructively, or overwrite the source database or files.
- Do not run a migration against the live source without first creating a verified backup.
- Start with a read-only inventory and export.
- Use a dry-run import into the new project's staging database.
- Do not assume a database type, schema, path, or runtime. Discover it from the actual repository and running instance.
- Do not copy secrets, browser cookies, OAuth tokens, API keys, session databases, or unrelated private data.
- Ask the user before accessing any data location that is ambiguous or outside the source project.
- Obtain explicit user approval before live export/import. The user has asked for historical data transfer, but the source layout and migration method still need inspection and confirmation.

## Data inventory

OpenCode must discover whether the source system stores data in:
- PostgreSQL, MySQL, SQLite or another database.
- Local JSON/CSV/YAML files.
- Browser local storage or IndexedDB.
- Filesystem upload/artifact directories.
- Object storage or mounted volumes.
- Email/provider metadata.
- Application logs or caches (only migrate meaningful user data; do not blindly import logs/caches).

Inventory at minimum:
1. Candidate profile and preferences.
2. Discovered jobs and original source URLs.
3. Match scores, scoring rationale and model metadata.
4. Shortlisted/saved jobs.
5. Applications and their statuses.
6. Applied dates, follow-up dates and status history.
7. Resume versions, cover letters and generated documents.
8. Recruiter/contact details and provenance.
9. Email/application message drafts and communication metadata.
10. Notes, tags and user annotations.
11. Campaign/search history where useful.
12. Settings that are safe and meaningful to migrate.

## Migration architecture

Implement a one-time, repeatable migration utility with separate commands:

- `inventory`: read-only source inventory and counts.
- `export`: create a versioned export bundle.
- `validate-export`: validate bundle structure and checksums.
- `dry-run-import`: map source records to target schema and report conflicts.
- `import`: import into the new project only after explicit approval.
- `verify`: compare source and target counts, relationships and artifact checksums.
- `report`: generate human-readable migration report.

Use a versioned export format (for example JSONL/CSV metadata plus an artifacts directory and manifest). Prefer native database backup tools for a consistent source snapshot where appropriate, but do not assume database technology.

## Mapping and preservation

- Preserve original source IDs in `legacy_source_id`.
- Store `legacy_source_system = "previous"` and source export timestamp.
- Preserve original created/updated/submitted timestamps and timezone offsets where available.
- Preserve original status as `legacy_status`; map to the new status with a documented mapping table.
- Preserve raw source values when mapping is uncertain; flag for review rather than discard.
- Keep duplicate job source references and merge only when identity is sufficiently certain.
- Never merge two application records merely because company and role names are similar.
- Preserve multiple applications to the same employer if they are genuinely distinct requisitions.
- Keep historical application events in chronological order.
- Copy resume and document artifacts byte-for-byte where possible; store SHA-256 checksums.
- If a referenced artifact is missing, create a migration warning and keep the metadata record.
- Do not migrate credentials or session tokens. Reconfigure integrations in the new app.

## Required reports

Before import:
- Source database type and location (do not expose secrets).
- Source record counts by entity.
- Artifact count and total size.
- Data categories excluded and reasons.
- Proposed field/status mappings.
- Duplicate/conflict estimates.
- Backup location and verification.
- Risks and unresolved ambiguities.

After dry run:
- Records eligible to import.
- Records requiring manual mapping.
- Records rejected and reason.
- Predicted target counts.
- Missing artifact references.
- Potential duplicates and conflicts.

After import:
- Source vs target counts by entity.
- Imported/skipped/failed counts.
- Relationship integrity results.
- Artifact checksum results.
- Sample application histories checked.
- Remaining warnings.
- Rollback instructions.

## Acceptance criteria

- Historical applications are visible in the new application tracker.
- Job title, company, URL, applied date, status and source are preserved where present.
- Match scores and explanations are retained where available.
- Historical resume artifacts open/download and map to the correct application.
- Contact and communication history is preserved where available.
- No source records were modified or deleted.
- Every skipped/missing/ambiguous record is reported.
- Counts reconcile or differences are explained.
- User reviews and accepts the final migration report before the migration is marked complete.
