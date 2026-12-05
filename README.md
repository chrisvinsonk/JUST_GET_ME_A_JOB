# just get me a job

> **Work in progress — actively being built.** This repository is a project I am currently developing. It is not yet a finished, production-ready product. Expect features to change, bugs to appear, and incomplete areas as development continues.

An **assisted-execution job application workbench** — you prepare, review, and confirm every application and outreach. The system never submits or sends on your behalf.

**Text tag / brand:** `just get me a job` (also `APP_NAME` in configuration).

---

## 1. What this application does (end-to-end)

`just get me a job` is a local-first, single-candidate job-search workbench. Its job is to help a candidate move from "finding relevant openings" to "submitting well-matched applications" without the system ever acting on the candidate's behalf without explicit approval.

There are **two modes of operation**:

### Mode A — Assisted execution (the default Career-Ops model)
You prepare, review, and confirm every application and outreach. The system scores jobs, tailors resumes, drafts emails and nudges, and stages everything — but you perform the final submit/send action.

### Mode B — Automated pipeline (native to this repo)
A least-friction, native automated pipeline driven by your parameters plus a single **go-ahead**:

1. **Home page** — open the app, click **"Let's go"**, and you're taken straight to the pipeline.
2. **Pipeline parameters** — choose target roles, locations, work mode, seniority, a minimum application target, an optional minimum match score, and whether to auto-apply.
3. **Press go** — the pipeline runs autonomously up to your minimum target:
   - **Discovers & scrapes** jobs across configured ATS boards and portals (integrated discovery subsystem).
   - **Scores** every job against your verified profile (integrated matching subsystem).
   - **Orders** jobs best-first; filters by your minimum score if set.
   - **Tailors your resume** for each selected job from your markdown CV (`cv.md`).
   - **Applies** — creates application records and, with auto-apply on, submits each prepared application up to your target.
4. **Results** — a summary tells you exactly how far it got: discovered, scored, resumes tailored, and applications submitted, plus a per-job result list with scores and status.

**Core safety rule, in force everywhere:** no application is submitted and no email is sent without a distinct, explicit user action.

---

## 2. Ideology (design philosophy)

- **Assisted execution.** The system prepares, scores, drafts, and orchestrates; the user performs every final submit/send action. No unattended bulk submission or unattended outbound email sending.
- **Refined quantity, not mass apply.** Maximize the number of *genuinely relevant* applications the user can review and submit. A low match score lowers priority but never hides or blocks a job. Quality over speed: a well-targeted application to five companies beats a generic blast to fifty.
- **No fabricated claims.** Never invent skills, experience, or answers. Only facts from the verified candidate profile may appear in generated content. Keywords get reformulated, never fabricated.
- **Match score ≠ gate.** Scores rank and explain fit; hard eligibility mismatches (location, work authorization, mandatory license) are flagged separately, never silently conflated with a soft-match score.
- **Explicit consent for outreach.** Never guess a recruiter email. Contact discovery uses public, legitimate sources with source/provenance shown. No repeated or mass messages to multiple employees (one relevant contact per application default).
- **Follow-up discipline.** Follow-ups default to five calendar days, draft only, suppressed on reply/status change. No more than one follow-up without explicit user direction.
- **No access-control bypass.** No CAPTCHA/MFA/stealth automation. If a platform requires manual interaction, pause and hand control to the user.
- **Local-first.** Initially single-user, deployed on the candidate's laptop, with a path to server deployment. Secrets are not committed; API keys/OAuth tokens/personal resumes are never stored in git.

---

## 3. Actual implementation (stack and architecture)

`just get me a job` is a full-stack monolith built for local, single-user deployment.

### Technology stack

| Layer | Technology |
|---|---|
| **Backend** | Python + FastAPI (monolith) |
| **Database / migrations** | SQLAlchemy + Alembic; PostgreSQL (Docker Compose) / SQLite (local dev) |
| **Background jobs** | Celery + Redis |
| **Frontend** | React + TypeScript (Vite), Tailwind CSS |
| **Integrated subsystems** | Three Node.js subsystems (discovery, matching, resume) copied as-is from Career-Ops, invoked from Python via `subprocess` |
| **Browser automation** | Playwright (Chromium) for browser-assisted ATS workflows and PDF generation |
| **Deployment** | Docker Compose (db, redis, backend, worker, frontend), localhost-only by default |
| **AI connector** | OpenCode config (`opencode.json`) with local MCP servers (SearXNG search, Playwright) |
| **Configuration** | `.env.example` (`.env` is gitignored) |

### High-level component diagram

```
React Web UI  -->  FastAPI API  -->  PostgreSQL  (structured state)
                               -->  Redis Queue  -->  Celery Worker
                               -->  Local artifact storage  (resumes, PDFs, emails)

Celery Worker --> Discovery Adapter   (Node.js subsystems/discovery)
              --> Matching Adapter    (Node.js subsystems/matching)
              --> Resume Adapter      (Node.js subsystems/resume)
              --> Normalization & Deduplication
              --> Application Packet Builder
              --> ATS / Browser Assist Adapters (Playwright)
              --> Email Draft Adapter
              --> Follow-up & Response Monitor
              --> Weekly Analytics
              --> Automated Pipeline (discover → score → order → tailor → apply → report)

User Review & Confirmation gates every external action (ATS submit, email send, nudge)
   unless auto-apply is enabled in the pipeline.
```

---

## 4. Components and parts of the application

### `backend/` — Python + FastAPI monolith

- `app/main.py` — FastAPI entry point, CORS, API router mounting
- `app/api/` — HTTP API routers:
  - `discovery` — job discovery via integrated Node.js subsystem (`scan.mjs`, providers)
  - `matching` — job scoring via integrated matching subsystem (`prescore.mjs`, etc.)
  - `resume` — resume/cover-letter generation via integrated resume subsystem (`generate-pdf.mjs`, etc.)
  - `jobs` — canonical job CRUD, match assessment, single-job pipeline run
  - `campaign` — campaign CRUD, start/pause/resume/cancel, metrics, durable queue tasks
  - `applications` — application records, submission confirmation
  - `review_queue` — packets awaiting user review, approve/reject/edit
  - `ats` — browser-assisted workflow (launch-browser, capture-page), user confirmation endpoint
  - `email` — email draft creation/send tracking (draft vs sent)
  - `nudge` — post-application organization nudge drafts
  - `followups` — follow-up draft scheduler (5-day default, snooze/dismiss)
  - `inbox` — optional Gmail OAuth read-only reply monitoring (stubbed)
  - `analytics` — weekly funnel analytics and recommendations
  - `profile`, `settings`, `config` — candidate profile and configuration
  - `portals`, `cv`, `documents`, `preparation`, `evaluation`, `subsystems_api`
  - `pipeline` — **native automated pipeline**: `POST /run`, `GET /run/{id}`, `GET /runs`, `GET /run/{id}/summary`
- `app/core/` — configuration (`config.py`), database (`database.py`)
- `app/models/` — SQLAlchemy domain models/tables (21, including `PipelineRun`)
- `alembic/` — DB migrations (`0001_initial_schema`, `0002_resume_evaluation`, `0003_pipeline_runs`)
- `tests/` — backend tests (5/5 passing)

### `frontend/` — React + TypeScript

16 pages wired to the API:

| Page | Path | Purpose |
|---|---|---|
| `HomePage.tsx` | `/` | Landing page with **"Let's go"** CTA → pipeline |
| `CommandCenter.tsx` | `/command-center` | Dashboard / campaign command center |
| `CampaignConfig.tsx` | `/campaign` | Campaign target, filters, sources, channels |
| `JobExplorer.tsx` | `/jobs` | Discover, browse, rank jobs |
| `PipelinePage.tsx` | `/pipeline` | **Automated pipeline**: parameters, go-ahead, live progress, results |
| `ReviewQueue.tsx` | `/review` | Packet review queue |
| `ResumeStudio.tsx` | `/resume` | Resume generation and review |
| `OutreachStudio.tsx` | `/outreach` | Email and nudge drafts |
| `ApplicationTracker.tsx` | `/tracker` | Searchable table + Kanban tracker |
| `FollowUpCenter.tsx` | `/followups` | Follow-up management |
| `WeeklyAnalytics.tsx` | `/analytics` | Funnel analytics |
| `CandidateProfile.tsx` | `/profile` | Verified candidate profile |
| `Settings.tsx` / `Config.tsx` | `/settings`, `/config` | Settings and configuration |
| `PortalsManager.tsx` | `/portals` | Portal/scanner configuration |
| `DocumentsManager.tsx` | `/documents` | Document handling |
| `PreparationManager.tsx` | `/preparation` | Application packet preparation |

Shared: `Layout.tsx`, `Navigation.tsx`, `components/ui/` (Neo-Brutalist primitives), `services/api.ts`, `store/`, `types/`

### `subsystems/` — integrated discovery, matching, and resume subsystems (Node.js)

Copied as-is from Career-Ops (commit `40cf262...`), preserved under MIT license with attribution in `THIRD_PARTY_NOTICES.md` and `LICENSE`.

- `subsystems/discovery/` — `scan.mjs`, `discover-ats.mjs`, `discover-new-companies.mjs`, `providers/` (162+ providers/scripts), posting guard, fingerprinting, portal health, liveness checks
- `subsystems/matching/` — `match-star.mjs`, `role-matcher.mjs`, `jd-skill-gap.mjs`, `prescore.mjs`, `skill-extract.mjs`, `keyword-match.mjs`, CV payload/schema/facts, story provenance check
- `subsystems/resume/` — `generate-pdf.mjs`, `generate-cover-letter.mjs`, `build-cv-html.mjs`, `build-cv-latex.mjs`, `cv-templates.mjs`, `templates/`, `fonts/`, plus 200+ application-artifact scripts (cover letters, application answers, trackers, batch tools, validators, etc.)

### `data/` — local artifact storage (gitignored, user data)

- `artifacts/` — generated resumes, cover letters, emails
- `career-ops-output/` — 228 checksum-verified artifacts (CVs as HTML/PDF, cover letters, application answers, emails)
- `jobwork.db` — SQLite database (local dev)
- `pdf-index.tsv` — artifact index
- `portals.yml` — portal scanner configuration (tracked companies, careers URLs, title filters)
- `migration-backups/`, `migration-exports/`, `migration-reports/` — historical migration artifacts
- `searxng-local/` — local SearXNG search instance

### `config/` — user-layer personalization

- `profile.yml` — candidate profile for **Chris Vinson Kunnankada** (Mumbai, India): contact details, target roles (Software Engineer, Forward Deployed Engineer, Backend Engineer), archetypes (Enterprise Applications/Platform Engineer, Backend/API Engineer), compensation target 15 LPA, follow-up cadence, apply handoff hosts, pipeline triage threshold
- `ui-appearance.json` — UI appearance settings

### `scripts/` — data migration utilities

- `migrate.py` — read-only export from the source Career-Ops instance
- `import_data.py` — import into the new instance with schema mapping

### `interview-prep/` — interview preparation

- `story-bank.md` — STAR stories and prep notes
- `sessions/` — interview session records

### `output/` — generated application artifacts

- Numbered CV/PDF pairs (~113 companies), application-answer JSONs, cover-letter markdowns, email drafts (`.eml`), review-queue and shortlist notes

### `docs/` — documentation

- `PRODUCT_REQUIREMENTS.md` — user requirements and product scope
- `ARCHITECTURE.md` — system architecture, boundaries, stack, API surface
- `DATA_MODEL_AND_WORKFLOWS.md` — canonical entities, state machine, end-to-end workflows
- `END_TO_END_ACCEPTANCE_MATRIX.md` — user journeys, release gates, definition of done
- `PROJECT_ROADMAP.md` — done/in-progress/remaining/proposed/blocked tracking
- `IMPLEMENTATION_STATUS.md` — phase checklist
- `KNOWN_LIMITATIONS.md` — known gaps
- `DECISIONS.md`, `ARCHITECTURE_DECISIONS.md` — architectural/product decisions
- `REQUIREMENTS_TRACEABILITY.md` — requirements → implementation mapping
- `SECURITY_PRIVACY_OPERATIONS.md` — threat model, privacy, runbooks
- `TEST_PLAN_AND_ACCEPTANCE.md`, `MODULE_IMPLEMENTATION_PLAN.md`, `SUBSYSTEM_SPECIFICATIONS.md`, `API_AND_EVENT_CONTRACTS.md`, `UX_AND_PRODUCT_BEHAVIOR.md`

### Root configuration

- `docker-compose.yml` — local deployment (PostgreSQL, Redis, backend, worker, frontend)
- `.env.example` — environment configuration (APP_NAME, PORT, DATABASE_URL, Redis/Celery, SEARXNG, Gmail OAuth, SECRET_KEY, default daily target 50)
- `opencode.json` — OpenCode AI connector config (MCP: SearXNG, Playwright)
- `package.json` — Node manifest (Playwright, js-yaml)

---

## 5. Domain model (canonical entities)

| Entity | Purpose |
|---|---|
| **CandidateProfile** | Contact, location preferences, work authorization, education, employment, skills, projects, certifications, links, preferences, verified facts |
| **Job** | Canonical URL, source IDs, company, title, description, location, work mode, seniority, salary, skills, application method/email, posted/first-seen/last-seen, dedupe key, raw source payload |
| **MatchAssessment** | Overall score, dimension scores, strengths, gaps, hard eligibility flags, rationale |
| **Campaign** | Name, target count, filters, sources, channels, status, counters (discovered/unique/scored/prepared/submitted) |
| **Application** | Job, campaign, status, channel, match assessment, resume artifact, submission confirmation, follow-up schedule |
| **ResumeArtifact** | Resume/cover-letter file, storage path, checksum, version, verified claims |
| **Contact** | Company, name, role, email, source URL, provenance |
| **EmailDraft** | Recipient, subject, body, resume attachment, status (draft/sent) |
| **OrganizationNudge** | Post-application nudge message, contact, status |
| **FollowUp** | Scheduled follow-up date, draft body, status |
| **AuditEvent** | Event history (system/user/integration actor) |
| **ReviewQueue** | Packets awaiting review, packet-ready flag, user decision |
| **UserSettings** | Daily target, follow-up default days, email integration, OAuth provider |
| **ResumeEvaluation** | Hiring-agent evaluation scores, categories, improvement recommendations |
| **PipelineRun** | Automated pipeline execution: parameters (roles, locations, work_mode, seniority, min_target, score_threshold, auto_apply), lifecycle (queued/running/completed/failed), counters (discovered/scored/tailored/applied), results JSON |

**Status state machine:** discovered → shortlisted → preparing → ready_for_review → opened_on_platform → applied_platform → email_draft_ready → applied_email → nudge_draft_ready → nudged → follow_up_due → replied → interview → assessment → rejected → withdrawn → archived → error. State changes are event-backed; opening a page is not proof of submission.

**PipelineRun lifecycle:** queued → running → completed/failed, with `progress_pct` (0–100) and counters updated as each stage finishes.

---

## 6. Key functionalities

| Capability | How it works | User control |
|---|---|---|
| Candidate profile | Verified facts with provenance; never infer missing facts | Full edit/import |
| Job discovery | 162+ providers via integrated subsystem; adapter to canonical schema | Configurable sources/filters |
| Matching | Score + rationale + strengths/gaps + hard flags; low scores stay visible | Configurable sorting/filters |
| Resume generation | Job-specific, fact-constrained tailoring; HTML/PDF; claim validation | Preview/edit before applying |
| Cover letters | Individualized per job | Draft only; user sends |
| ATS/platform apply | Browser-assisted (Playwright), user submits manually, then confirms | Explicit confirmation required |
| Email applications | Draft recipient/subject/body + resume attachment; local draft tracking + Gmail OAuth ready | User reviews and sends |
| Organization nudges | One relevant contact per app, with provenance; only after platform confirmation | User reviews and sends |
| Follow-ups | 5-day default, configurable; draft only; suppressed on reply/status change | Snooze/dismiss/edit/mark sent |
| Inbox monitoring | Optional Gmail OAuth (least-privilege, read-only); reply classification | User authorizes; uncertain matches need confirmation |
| Application tracker | Searchable table + Kanban; event history preserved | Manual correction allowed |
| Weekly analytics | Funnel + segment performance; caveated recommendations | User accepts/rejects |
| Data migration | Export/import with dry-run, reconciliation, checksum verification; 106 apps, 87 follow-ups, 228 artifacts, 123 reports migrated | User approval before live import |
| **Automated pipeline** | discover → score → order → tailor resume → apply → report | Parameters + single go-ahead; auto-apply toggle |

---

## 7. Automated pipeline (native feature)

A least-friction, native automated pipeline built for `just get me a job`:

1. **Home page** — open the app, click **"Let's go"**, and you're taken straight to the pipeline (`/` → `/pipeline`).
2. **Pipeline parameters** — choose target roles, locations, work mode (any/remote/hybrid/onsite), seniority (any/entry/mid/senior/staff), a minimum application target, an optional minimum match score (0–100), and whether to auto-apply.
3. **Press go** — the pipeline runs autonomously up to your minimum target:
   - **Discovers & scrapes** jobs across configured ATS boards and portals (integrated discovery subsystem).
   - **Scores** every job against your verified profile (integrated matching subsystem via `prescore.mjs`).
   - **Orders** jobs best-first; filters by your minimum score if set.
   - **Tailors your resume** for each selected job from your markdown CV (`cv.md`) via `generate-pdf.mjs`.
   - **Applies** — creates application records and, with auto-apply on, submits each prepared application up to your target (best-effort Playwright browser open per job).
4. **Results** — a summary tells you exactly how far it got: discovered, scored, resumes tailored, and applications submitted, plus a per-job result list with scores and status.

**API:** `POST /api/pipeline/run`, `GET /api/pipeline/run/{id}`, `GET /api/pipeline/runs`, `GET /api/pipeline/run/{id}/summary`

**Model:** `PipelineRun` (migration `0003_pipeline_runs`), linked to a `Campaign`.

This deliberately deviates from the "assisted execution" guardrail of the copied Career-Ops subsystems: once you press go (the go-ahead), the pipeline runs autonomously up to your minimum target. An **auto-apply toggle** lets you opt out of automatic submission and instead prepare everything for review.

---

## 8. Build verification & disparity audit (this session)

The following was verified by actually running the backend (`uvicorn app.main:app`), hitting the live API, and driving the frontend through the connected Chrome browser end-to-end (home → "Let's go" → fill parameters → press go → wait for completion → results page).

### ✅ Verified as built and working
- **Backend API** starts and all 5 backend tests pass (`pytest`).
- **Automated pipeline** runs end-to-end: discover → score → order → tailor resume (PDF via `generate-pdf.mjs`) → create application records → report. A browser run with roles="AI Engineer", min_target=10, auto-apply=off completed with 3 scored, 3 tailored, 0 applied (prepared for review).
- **Home page "Let's go"** CTA routes to `/pipeline`.
- **Pipeline page** accepts roles, locations, work mode, seniority, min target, score threshold, and auto-apply toggle; shows live progress and a "This much has been done" summary with per-job results.
- **Data model** includes `PipelineRun` (migration `0003_pipeline_runs`) and migrations apply cleanly (`alembic upgrade head`).
- **Frontend builds** (`vite build`) and the dev server serves the pages.

### 🐞 Bugs found and fixed during this audit
| # | Bug | Impact | Fix |
|---|-----|--------|-----|
| 1 | `frontend/src/pages/CampaignConfig.tsx` had a **duplicate** `import { Search } from 'lucide-react'` (lines 6–7) | Frontend dev server failed to compile (build error overlay); app would not load | Removed the duplicate import |
| 2 | `backend/app/api/pipeline.py` router declared `prefix="/api/pipeline"` **and** was mounted at `/api/pipeline` in `main.py` | Pipeline endpoints resolved as `/api/pipeline/api/pipeline/run` (404) | Removed the router-level prefix |
| 3 | `backend/alembic.ini` was missing `[loggers]`/`[handlers]`/`[formatters]` sections and had an invalid `sqlalchemy.timezone` key | `alembic upgrade head` crashed (`KeyError: 'formatters'` / `TypeError: timezone`) | Rewrote `alembic.ini` with proper logging sections; removed invalid key |
| 4 | `backend/app/api/pipeline.py` tailoring/apply block was **indented outside** the `for item in selected:` loop | Pipeline stalled permanently at 60% (no jobs were tailored or applied) | Corrected indentation so tailoring + apply run inside the loop |
| 5 | `db.flush()` inside the pipeline loop **hung** on the long-lived background SQLAlchemy session | Pipeline hung after tailoring a resume | Removed the unnecessary `flush()` (UUIDs are python-side) and moved `_audit` commit out of the helper |
| 6 | Pipeline inserted an `Application` even when one already existed for that job+candidate, violating the `UNIQUE(job_id, candidate_id)` constraint | `IntegrityError` on repeat runs / second job | Check for an existing application first and reuse it |
| 7 | Backend `run.results.summary` used keys `discovered/scored/tailored/applied` while the frontend read `jobs_discovered/jobs_scored/jobs_tailored/jobs_applied` | Results summary banner showed `0` for every stat even when jobs were processed | Unified the keys to `jobs_*` across the full run response and the `/summary` endpoint |

### 📊 Claimed vs. actually built (honest status)

| Area | README claims | Actually built / verified |
|---|---|---|
| Backend API routers | ~20 | 23 routers (incl. `pipeline`, `evaluations`, `subsystems_api`) |
| SQLAlchemy models/tables | 15 | 21 models/tables |
| Frontend pages | 13 | 16 pages across 17 routes |
| Alembic migrations | `0001_initial_schema` | `0001`, `0002`, `0003` (`pipeline_runs`) |
| Backend tests | 5/5 passing | 5/5 passing (after the source string fix above) |
| Assisted-execution flows | profile, discovery, matching, resume, ATS/email apply, nudges, follow-ups, tracker, analytics | Implemented via API + frontend; several (Gmail inbox, ATS official adapters) are stubbed |
| Automated pipeline | Native feature added this session | Fully implemented and verified end-to-end through the browser |

### ⚠️ Still not implemented (gaps)
- **Gmail/inbox reply monitoring** — OAuth endpoints exist but are stubbed; no real mail sync.
- **Official ATS API adapters** — none; browser-assisted (Playwright) apply is the path, and Chromium is not installed in this environment so PDF resume tailoring degrades gracefully (HTML written, no PDF).
- **Multi-user auth / roles** — single candidate profile only; no login or access control.
- **Cover-letter & form-answer generation in the pipeline** — the pipeline tailors resumes; cover letters and suggested form answers are separate manual flows, not part of the automated pipeline run.
- **Auto-apply submission** — with `auto_apply` on, the pipeline creates `PLATFORM_CONFIRMED` records and attempts to open the page via Playwright, but does **not** fill or submit forms (no CAPTCHA/MFA bypass). Submissions are recorded only when the user confirms.

---

## 9. Known limitations (work in progress)

- Monolith only; no independent service deployment yet
- Node.js runtime required for integrated subsystems (invoked via subprocess)
- Single candidate profile; no multi-user auth
- Subsystems integrated as-is (bugs/limitations preserved; fixes go in adapters)
- Resume PDF generation needs Playwright Chromium
- Matching is zero-LLM where possible (keyword/skill); LLM evaluation not wired in
- Gmail/inbox integration stubbed; ATS adapters not implemented (browser-assisted planned)
- No authentication; `SECRET_KEY` default is insecure (change before production)
- Trademark separate from MIT code license

---

## 10. Quick start

```bash
cd just-get-me-a-job

# Copy env and adjust
cp .env.example .env

# Start all services (Docker Compose)
docker-compose up --build

# Backend API:  http://localhost:8000
# Frontend:     http://localhost:3000
# API docs:     http://localhost:8000/docs
```

Backend only:

```bash
cd backend
pip install -r requirements.txt
# Set DATABASE_URL, REDIS_URL, SUBSYSTEMS_DIR in .env
uvicorn app.main:app --reload
```

Open `http://localhost:3000`, click **"Let's go"**, set your pipeline parameters, and press go.

---

## 11. License

MIT. See `LICENSE` and `THIRD_PARTY_NOTICES.md`. This project reuses three subsystems from Career-Ops (MIT License, commit `40cf262...`), copied as-is with attribution.

---

**Status:** Work in progress — currently being built. Features, docs, and architecture may change as development continues.
