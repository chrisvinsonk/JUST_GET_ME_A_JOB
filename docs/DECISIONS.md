# Decisions — just get me a job

**Last updated:** 2026-12-02

## D-001: Project name and location
**Decision:** Project repository at `/Users/chris/Documents/Workshop/job automation/just_get_me_a_job/`. Display name: **just get me a job**.  
**Rationale:** User specified the repo should be inside `job automation` and named `JUST_GET_ME_A_JOB`. The directory `just_get_me_a_job` already contained the spec package, so it is used as the project root.

## D-002: Stack
**Decision:** Python + FastAPI (backend), React + TypeScript (frontend), PostgreSQL (database), SQLAlchemy + Alembic (ORM/migrations), Redis + Celery (background tasks), Playwright (browser assistance), Docker Compose (local deployment).  
**Rationale:** Matches the preferred stack in `docs/ARCHITECTURE.md`. Monolithic architecture as requested — single repo, single deployable unit.

## D-003: Integrate subsystems
**Decision:** Integrate job discovery, intelligent matching, and resume generation (MIT license, commit `40cf262...`). Preserve all copyright headers. Integrate via thin Python adapters that invoke the Node.js scripts via `subprocess`.
**Rationale:** MIT license permits copying with attribution. User explicitly approved integration. Independently runnable — no runtime import from external directory.

## D-004: Monolithic architecture
**Decision:** Backend and frontend in one repository; Docker Compose orchestrates db, redis, backend, worker, frontend.  
**Rationale:** User requested monolithic architecture for now. Simpler deployment, single codebase, easier to iterate.

## D-005: AI connectors (OpenCode)
**Decision:** `opencode.json` uses MCP server `mcp-searxng` (local, `npx -y mcp-searxng`) and Playwright MCP.
**Rationale:** User requested the AI connectors match the OpenCode configuration.

## D-006: Daily application target
**Decision:** Default 50, fully configurable in the application via `/api/settings` and campaign `daily_target`. Not a hard cap.  
**Rationale:** Product requirement — target is a planning target, not a guarantee or reason to submit unsuitable applications.

## D-007: Match score as ranking, not gate
**Decision:** Match scores control ranking/prioritization only. Low-scoring jobs are visible and not blocked. Hard eligibility conflicts are tracked separately and visible.  
**Rationale:** Product requirement — "refined quantity; do not block jobs solely because the reused matcher gives a low score."

## D-008: Assisted execution — no unattended submission
**Decision:** Every application submission and every email send requires a distinct explicit user action. The system prepares, validates, queues, and tracks; the user confirms/sends.  
**Rationale:** Core safety requirement. No auto-submit, no unattended email.

## D-009: Follow-up default
**Decision:** Five calendar days after confirmed submission; configurable; draft only; suppressed when reply/status change exists.  
**Rationale:** Product requirement.

## D-010: No CAPTCHA/MFA bypass
**Decision:** If a platform requires CAPTCHA/MFA/manual interaction, pause and hand control to the user. No bypass of access controls, rate limits, or anti-bot systems.  
**Rationale:** Safety requirement; respect platform ToS.
