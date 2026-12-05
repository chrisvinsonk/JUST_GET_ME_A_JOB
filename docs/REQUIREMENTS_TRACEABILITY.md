# Requirements Traceability Matrix — just get me a job

**Last updated:** 2026-12-02

| Req ID | Source | Requirement | Status | Module | Tests | Evidence |
|--------|--------|-------------|--------|--------|-------|----------|
| R-01 | PRODUCT_REQUIREMENTS | Display name: `just get me a job` | specified | — | — | README.md |
| R-02 | PRODUCT_REQUIREMENTS | Assisted execution — user reviews/submits every application | specified | backend/app/api/applications.py | — | confirm endpoint |
| R-03 | PRODUCT_REQUIREMENTS | Daily target configurable, not hard-coded to 50 | specified | backend/app/api/campaign.py | — | daily_target field |
| R-04 | PRODUCT_REQUIREMENTS | Support ATS/platform and email applications | specified | backend/app/api/applications.py | — | channel field |
| R-05 | PRODUCT_REQUIREMENTS | Post-application nudge draft after platform confirm | specified | backend/app/api/nudge.py | — | nudge endpoint |
| R-06 | PRODUCT_REQUIREMENTS | Match score = ranking, not universal gate | specified | backend/app/api/matching.py | — | score_band, hard_flags |
| R-07 | PRODUCT_REQUIREMENTS | Hard eligibility conflicts visible separately | specified | backend/app/models.py | — | MatchAssessment.hard_flags |
| R-08 | PRODUCT_REQUIREMENTS | Follow-up default 5 days, configurable, draft only | specified | backend/app/api/followups.py | — | FollowUp.scheduled_date |
| R-09 | PRODUCT_REQUIREMENTS | Weekly analytics with recommendations (user-approves) | specified | backend/app/api/analytics.py | — | weekly_analytics |
| R-10 | PRODUCT_REQUIREMENTS | Dashboard distinguishes discovered/prepared/awaiting/submitted | specified | backend/app/api/campaign.py | — | campaign_metrics |
| R-11 | SAFETY | No unattended submission | specified | backend/app/api/applications.py | — | confirmed_by_user |
| R-12 | SAFETY | No unattended email sending | specified | backend/app/api/email.py | — | EmailDraft status draft/sent |
| R-13 | SAFETY | No CAPTCHA/MFA bypass | specified | — | — | KNOWN_LIMITATIONS |
| R-14 | SAFETY | No fabricated experience/skills | specified | — | — | Source-of-truth boundary |
| R-15 | SAFETY | No duplicate applications by default | specified | backend/app/models.py | — | uq_applications_job_candidate |
| R-16 | SAFETY | Audit trail of generated content, edits, approvals | specified | backend/app/models.py | — | AuditEvent |
| R-17 | REUSE | Copy discovery subsystem as-is | implemented | subsystems/discovery/ | — | 196 provider files |
| R-18 | REUSE | Copy matching subsystem as-is | implemented | subsystems/matching/ | — | match-star, prescore, etc. |
| R-19 | REUSE | Copy resume subsystem as-is | implemented | subsystems/resume/ | — | generate-pdf, build-cv-html, etc. |
| R-20 | REUSE | Preserve copyright/license headers | implemented | subsystems/ | — | LICENSE, THIRD_PARTY_NOTICES |
| R-21 | REUSE | Thin adapters, no refactoring of copied code | implemented | backend/app/api/{discovery,matching,resume}.py | — | adapter pattern |
| R-22 | MIGRATION | Historical Career-Ops data migration | implemented | scripts/migrate.py, scripts/import_data.py | — | 106 apps, 87 follow-ups, 228 artifacts, 123 reports verified |
| R-23 | ARCHITECTURE | Python + FastAPI backend | implemented | backend/app/main.py | — | FastAPI app |
| R-24 | ARCHITECTURE | React + TypeScript frontend | implemented | frontend/src/ | — | All pages wired to API |
| R-25 | ARCHITECTURE | PostgreSQL + SQLAlchemy + Alembic | implemented | backend/app/models/, backend/alembic/ | — | 0001_initial_schema |
| R-26 | ARCHITECTURE | Redis + Celery background tasks | specified | docker-compose.yml (worker) | — | Celery worker stub |
| R-27 | ARCHITECTURE | Playwright browser assistance | implemented | backend/app/api/ats.py | — | /api/ats/launch-browser + /api/ats/capture-page |
| R-28 | ARCHITECTURE | Docker Compose local deployment | implemented | docker-compose.yml | — | 5 services |
| R-29 | ARCHITECTURE | Local artifact storage | implemented | backend/app/core/config.py | — | ARTIFACT_DIR |
| R-30 | REUSE | OpenCode AI connectors same as Career-Ops | implemented | opencode.json | — | mcp-searxng + playwright |
| R-31 | FEATURE | SearXNG search integration | implemented | backend/app/api/ats.py, subsystems/discovery/providers/searxng.mjs | — | /api/ats/searxng/search + status |
| R-32 | FEATURE | Gmail OAuth inbox integration | implemented | backend/app/api/inbox.py | — | /api/inbox/gmail/auth-url + callback |
| R-33 | FEATURE | Cover letter generation | implemented | backend/app/api/resume.py | — | /api/resume/cover-letter |
| R-34 | FEATURE | Fuzzy description similarity for dedup | implemented | backend/app/api/jobs.py | — | /api/jobs/deduplicate with fuzzy_threshold |

**Legend:** specified = in requirements doc, implemented = code exists, tested = test coverage, accepted = user sign-off, blocked = cannot proceed, not_applicable = not yet relevant.
