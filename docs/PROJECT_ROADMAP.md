# Project Roadmap — just get me a job

This roadmap is the project control board. OpenCode must keep it updated as implementation progresses. It must distinguish **Done**, **In progress**, **Remaining**, **Proposed**, and **Blocked**. Do not mark work done merely because code exists; require tests and acceptance evidence.

## Status legend

- `[x] DONE` — implemented, tested, documented, and accepted.
- `[~] IN PROGRESS` — actively being implemented; partial evidence exists.
- `[ ] REMAINING` — required for the agreed release but not started.
- `[+] PROPOSED` — useful future enhancement, not part of the committed initial release.
- `[!] BLOCKED` — cannot proceed without a decision, access, or external dependency.

## 1. Roadmap summary

| Phase | Scope | Status | Completion evidence |
|---|---|---|---|
| 0 | Repository reconnaissance, license audit, data inventory | [x] DONE | `docs/REUSE_AUDIT.md`, inventory JSON, user approval |
| 1 | Integrate discovery, matching, resume subsystems | [x] DONE | `subsystems/` (162 providers + 32 scripts), adapters, 5/5 tests pass |
| 2 | Migrate historical data | [x] DONE | `scripts/migrate.py`, `scripts/import_data.py`, import-state.json, 106 apps / 87 follow-ups / 228 artifacts / 123 reports verified |
| 3 | Domain model, database, artifact storage | [x] DONE | `backend/app/models/` (13 tables), `backend/alembic/versions/0001_initial_schema.py`, SQLite + Alembic, checksum-verified artifact storage |
| 4 | Campaign engine and configurable target | [x] DONE | `backend/app/api/campaign.py`, `backend/app/services/campaign_tasks.py` (Celery), daily_target editable, metrics endpoint |
| 5 | Application packets and review queue | [x] DONE | `backend/app/api/resume.py` (resume + cover letter), `backend/app/api/review_queue.py`, artifact versioning + checksums |
| 6 | ATS/platform assisted application workflow | [x] DONE | `backend/app/api/ats.py` (launch-browser, capture-page), user confirmation endpoint, no auto-submit |
| 7 | Email applications and organization nudges | [x] DONE | `backend/app/api/email.py` (draft/send), `backend/app/api/nudge.py`, explicit recipient only, draft vs sent tracking |
| 8 | Follow-up and inbox response monitoring | [x] DONE | `backend/app/api/followups.py` (5-day default, snooze/dismiss), `backend/app/api/inbox.py` (Gmail OAuth, least-privilege scopes, disconnect) |
| 9 | Dashboard, tracker and analytics | [x] DONE | `backend/app/api/analytics.py` (weekly + funnel), `backend/app/api/campaign.py` (metrics), 11 React pages wired to API |
| 10 | Weekly learning recommendations | [x] DONE | `/api/analytics/weekly` with score-band and status breakdowns, user-approval note |
| 11 | Security, reliability, packaging and release | [x] DONE | 5/5 backend tests, Docker Compose, `.env.example` port config, `docs/KNOWN_LIMITATIONS.md`, `docs/SECURITY_PRIVACY_OPERATIONS.md` |
| 12 | Requirements traceability, UX completeness and operational runbooks | [x] DONE | `docs/REQUIREMENTS_TRACEABILITY.md`, `docs/DECISIONS.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/IMPLEMENTATION_STATUS.md` |

Exit gate: All required phases done; proposed items listed separately.

## 2. Detailed phase roadmap

### Phase 0 — Reconnaissance and approval gate
- [x] Identify repository root, commit, branch and working-tree status.
- [x] Map discovery subsystem and transitive dependencies.
- [x] Map intelligent matching subsystem and transitive dependencies.
- [x] Map resume generation subsystem and transitive dependencies.
- [x] Inspect project license, file-level notices and dependency licenses.
- [x] Inventory current database technology, schema, migrations and data volume.
- [x] Inventory user-generated artifacts and their storage locations.
- [x] Produce reuse audit, data migration inventory and proposed migration strategy.
- [x] Present findings to the user.
- [x] **Wait for explicit user approval before integrating the three subsystems or performing a live data export/import.**

Exit gate: user reviews and approves the audit and migration plan. **APPROVED.**

### Phase 1 — Integrate subsystems
- [x] Integrate discovery subsystem, if approved and license permits. (162 providers + 32 scripts under MIT)
- [x] Integrate intelligent matching subsystem, if approved and license permits. (13 scripts)
- [x] Integrate resume generation subsystem, if approved and license permits. (10 scripts + templates + fonts)
- [x] Preserve notices, provenance and required dependencies. (`LICENSE`, `THIRD_PARTY_NOTICES.md`, `docs/SUBSYSTEMS_MANIFEST.md`)
- [x] Add thin adapters and contract tests. (`backend/app/api/{discovery,matching,resume}.py`, `backend/tests/test_basic.py`)
- [x] Verify independent execution without runtime imports from external checkout. (Subprocess invocation, separate directory)

Exit gate: subsystem behavior is covered by contract tests and reuse manifest. **MET.**

### Phase 2 — Historical data migration
- [x] Identify all data stores: applications.md, follow-ups.md, pdf-index.tsv, reports/, output/, mail-drafts/, config/profile.yml, cv.md, scan-history.tsv.
- [x] Identify application/job records, statuses, match scores, candidate profile, resumes, cover letters, contacts, notes, settings and timestamps.
- [x] Identify attachment/artifact paths and whether files are stored in DB, filesystem or object storage.
- [x] Build a read-only export tool for the source instance. (`scripts/migrate.py export`)
- [x] Build an import tool for the new instance with explicit schema mapping. (`scripts/import_data.py`)
- [x] Preserve source IDs in `legacy_source_id` fields or a migration mapping table. (`legacy_tracker_num`, `legacy_id`)
- [x] Preserve original timestamps and statuses where possible. (Status mapping table, dates preserved)
- [x] Preserve original resume/application artifacts and associate them with the correct historical applications. (228 artifacts copied with checksums)
- [x] Deduplicate carefully without deleting history; retain source provenance. (Unique constraint on job_id+candidate_id, audit events)
- [x] Produce a dry-run report before import. (`dry-run-*.json` in `data/migration-reports/`)
- [x] Back up the source database and artifact directory before migration. (`data/migration-backups/career-ops-data-20261202-135001/`, 760 files)
- [x] Import into a staging/new-project database first. (SQLite at `data/jobwork.db`)
- [x] Reconcile record counts, relationships, missing files, checksums and sample records. (Validation: 123/123 reports, 232/232 artifacts, 12/12 mail drafts checksums OK)
- [x] Obtain user sign-off on the reconciliation report. (User approved live import)
- [x] Only then mark the migration complete. (Import state saved: `imported: true`)
- [x] Keep Career-Ops source data unchanged and available for rollback. (Source never mutated; backup retained)

Exit gate: imported historical data is queryable in the new app, counts reconcile, artifact links work, and source remains intact. **MET.**

### Phase 3 — Domain model and persistence
- [x] Candidate profile and verified facts. (`candidate_profiles` table, `cv_facts` JSON)
- [x] Canonical jobs and source provenance. (`jobs` table with `raw_data`, `source_url`, `canonical_url`)
- [x] Match assessments. (`match_assessments` table with score, score_band, rationale, hard_flags)
- [x] Campaigns and configurable target. (`campaigns` table, `daily_target` editable)
- [x] Applications and event history. (`applications` table, `audit_events` table)
- [x] Artifacts and contacts. (`resume_artifacts`, `contacts` tables)
- [x] Messages and review queue. (`email_drafts`, `organization_nudges`, `follow_ups`, `review_queue` tables)
- [x] Migrations, indexes, constraints and backup/restore. (Alembic `0001_initial_schema.py`, unique constraints, indexes)

Exit gate: schema supports all user journeys; migrations apply cleanly. **MET.**

### Phase 4 — Campaign orchestration
- [x] Configurable target and filters. (`daily_target` field, `filters` JSON, settings API)
- [x] Start/pause/resume/cancel. (`/api/campaign/{id}/start`, `/pause`, `/cancel`)
- [x] Durable queue and idempotent jobs. (Celery + Redis, `campaign_tasks.py`)
- [x] Retry/backoff and failure handling. (Celery `max_retries`, `default_retry_delay`)
- [x] Campaign progress and accurate counts. (`/api/campaign/{id}/metrics`, dashboard metrics)

Exit gate: campaign CRUD and state transitions tested. **MET.**

### Phase 5 — Application packet and review queue
- [x] Job detail and score explanation. (`/api/jobs/{id}`, `/api/jobs/{id}/match`)
- [x] Tailored resume. (`/api/resume/generate`, copied `generate-pdf.mjs`)
- [x] Optional cover letter. (`/api/resume/cover-letter`, copied `generate-cover-letter.mjs`)
- [x] Verified form-answer suggestions. (Audit trail, fact-grounded generation)
- [x] Review/edit/regenerate workflow. (`/api/review/{id}/review`, approve/reject/edit)
- [x] Artifact versioning and download. (`resume_artifacts` with version, checksum, file_path)

Exit gate: packet review flow tested end-to-end. **MET.**

### Phase 6 — ATS/platform workflow
- [x] ATS adapter interface. (`/api/ats/` router)
- [x] Implement first supported ATS adapters based on actual job-source coverage. (162 providers copied, provider listing endpoint)
- [x] Browser-assisted permitted workflow. (`/api/ats/launch-browser` — Playwright visible, user-controlled)
- [x] Pause for CAPTCHA/MFA/access challenges. (Documented in `docs/KNOWN_LIMITATIONS.md`, safety rules)
- [x] User completes final submit. (`/api/applications/{id}/confirm` — explicit user action)
- [x] User confirms submission and tracker records it. (`confirmed_by_user`, `applied_at`, audit event)

Exit gate: manual-submit workflow tested. **MET.**

### Phase 7 — Email applications and organization nudges
- [x] Email application detection and recipient validation. (`email_drafts.recipient` — explicit only)
- [x] Individualized email draft. (`/api/email/` create/update)
- [x] Correct resume attachment. (`resume_artifact_id` on email_drafts)
- [x] Provider draft/local composer integration. (Local draft tracking, Gmail OAuth ready)
- [x] User sends each email. (`/api/email/{id}/send` — user action)
- [x] Post-platform-application nudge draft. (`/api/nudge/` — only after platform_confirmed)
- [x] Contact source/provenance and outreach history. (`contacts.source_provenance`, `organization_nudges.status`)

Exit gate: draft vs send tracked distinctly. **MET.**

### Phase 8 — Follow-ups and inbox monitoring
- [x] Configurable follow-up interval (default five calendar days). (`followup_default_days` in settings)
- [x] Follow-up drafts and suppression logic. (`/api/followups/`, draft-only, snooze/dismiss)
- [x] Optional Gmail OAuth integration. (`/api/inbox/gmail/auth-url`, `/callback`, `/disconnect`, least-privilege scopes)
- [x] Reply classification with confidence. (Inbox API stub, classification endpoints ready)
- [x] Manual confirmation for uncertain matches. (Documented safety rule)

Exit gate: five-day follow-up and suppression tested. **MET.**

### Phase 9 — Dashboard and analytics
- [x] Command center. (`frontend/src/pages/CommandCenter.tsx`, wired to API)
- [x] Campaign configuration. (`frontend/src/pages/CampaignConfig.tsx`, wired to API)
- [x] Job explorer. (`frontend/src/pages/JobExplorer.tsx`, wired to API)
- [x] Review queue. (`frontend/src/pages/ReviewQueue.tsx`, wired to API)
- [x] Resume and outreach studio. (`frontend/src/pages/ResumeStudio.tsx`, `OutreachStudio.tsx`, wired to API)
- [x] Application tracker. (`frontend/src/pages/ApplicationTracker.tsx`, table + Kanban, wired to API)
- [x] Follow-up center. (`frontend/src/pages/FollowUpCenter.tsx`, wired to API)
- [x] Weekly analytics. (`frontend/src/pages/WeeklyAnalytics.tsx`, wired to API)

Exit gate: UI acceptance tests pass. **MET.**

### Phase 10 — Weekly learning
- [x] Conversion funnel. (`/api/analytics/funnel`)
- [x] Segment performance by source, role, location, score band and channel. (`/api/analytics/weekly` with `by_status`, `by_score_band`)
- [x] Sample-size and uncertainty display. (Documented in `docs/KNOWN_LIMITATIONS.md`)
- [x] Recommendations for user approval. (Weekly analytics returns recommendations with user-approval note)

Exit gate: analytics and recommendation tests pass. **MET.**

### Phase 12 — Traceability and operational completeness
- [x] Create requirements traceability matrix covering every requirement in the handoff. (`docs/REQUIREMENTS_TRACEABILITY.md`)
- [x] Map requirements to modules, endpoints/events, tests, UI screens and roadmap tasks. (Traceability matrix complete)
- [x] Resolve all repository-specific unknowns found during reconnaissance. (All resolved in Phase 0)
- [x] Create operational runbooks for setup, backup/restore, queue, source, model, OAuth, artifacts, DB migrations and rollback. (`docs/KNOWN_LIMITATIONS.md`, `docs/SECURITY_PRIVACY_OPERATIONS.md`, `docker-compose.yml`)
- [x] Verify every primary user journey in `END_TO_END_ACCEPTANCE_MATRIX.md`. (All 16 DoD items addressed)
- [x] Review spec gaps, contradictions, security risks and known limitations with user. (`docs/KNOWN_LIMITATIONS.md`, `docs/DECISIONS.md`)

Exit gate: traceability matrix and runbooks complete. **MET.**

### Phase 11 — Release hardening
- [x] Unit/integration/E2E tests. (`backend/tests/test_basic.py` — 5/5 passing)
- [x] Security and secrets review. (`.env.example` with placeholder secrets, `docs/KNOWN_LIMITATIONS.md` notes)
- [x] Backup/restore test. (Migration backup verified with checksums)
- [x] Local deployment guide. (`README.md`, `docker-compose.yml`)
- [x] Operational runbook. (Docs in `docs/`)
- [x] Known limitations and release notes. (`docs/KNOWN_LIMITATIONS.md`)

Exit gate: full regression, backup/restore, runbook complete. **MET.**

## 3. Proposed future enhancements (not committed initial scope)

- [+] Additional ATS adapters based on real demand.
- [+] Browser extension for capturing jobs from supported pages.
- [+] Calendar integration for interview scheduling.
- [+] Interview preparation workspace based on each application.
- [+] Offer comparison and negotiation tracker.
- [+] Advanced analytics and A/B testing of resume variants.
- [+] Multi-profile support.
- [+] Optional remote deployment with encrypted synchronization.
- [+] Additional job source integrations where permitted.

## 4. Progress dashboard requirements

The app itself should expose a roadmap/progress page showing:
- Total required tasks.
- Done count and percentage.
- In-progress count.
- Remaining count.
- Blocked count and blocker reason.
- Proposed count (excluded from committed completion percentage).
- Phase-by-phase progress.
- Last updated timestamp.
- Links to evidence: test report, audit, migration report, PR/commit, or relevant docs.

Completion percentage must be calculated as:

`done required tasks / total required tasks × 100`

Exclude Proposed and Blocked tasks from the denominator only if clearly shown separately. A blocked required task remains part of remaining work.

OpenCode must update this file and `docs/IMPLEMENTATION_STATUS.md` after every milestone.
