# Architecture Decisions — just get me a job

**Last updated:** 2026-12-02

## ADR-001: Monolithic architecture
**Status:** Accepted  
**Decision:** Single repository containing backend (FastAPI) and frontend (React), deployed together via Docker Compose.  
**Rationale:** User requested monolithic architecture for simplicity. No need for inter-service communication, API gateways, or independent deployment at this stage.  
**Consequences:** Simpler ops, but coupling between backend and frontend. Can be split later if needed.

## ADR-002: Reuse subsystems as-is via subprocess adapters
**Status:** Accepted  
**Decision:** Integrate job discovery, intelligent matching, and resume generation from previous system (MIT license). Invoke Node.js scripts from Python via `subprocess`. Thin adapters translate schemas.  
**Rationale:** Preserves behavior exactly as required. MIT license permits copying with attribution. Independently runnable (no runtime import from external directory).  
**Consequences:** Node.js runtime required. Any bugs in original code are preserved. Adapters add a translation layer.

## ADR-003: Python + FastAPI + SQLAlchemy + Alembic + PostgreSQL
**Status:** Accepted  
**Decision:** Use the preferred stack from `docs/ARCHITECTURE.md`.  
**Rationale:** Matches documented conventions. SQLAlchemy/Alembic give strong ORM and migration support. PostgreSQL is robust for relational data (jobs, applications, campaigns, audit).  
**Consequences:** Requires PostgreSQL and Redis in dev/production.

## ADR-004: Redis + Celery for background tasks
**Status:** Accepted  
**Decision:** Use Redis as broker and Celery for durable workers (campaign queue, retries, backoff).  
**Rationale:** Matches documented stack. Provides durable queue, retries, backoff, concurrency controls required by the campaign engine.  
**Consequences:** Additional infrastructure (Redis) to run.

## ADR-005: Match score = ranking, not eligibility gate
**Status:** Accepted  
**Decision:** Low-scoring jobs are visible and not blocked. Scores control ranking/prioritization only. Hard eligibility conflicts are separate and visible.  
**Rationale:** Product requirement — "refined quantity; do not block jobs solely because the reused matcher gives a low score."  
**Consequences:** Users may see more jobs including low-quality ones; they must use judgment.

## ADR-006: Assisted execution — no auto-submit
**Status:** Accepted  
**Decision:** Every application submission and email send requires explicit user confirmation. The system prepares and tracks; the user acts.  
**Rationale:** Core safety requirement.  
**Consequences:** Slower than full automation, but safe and compliant with platform rules.

## ADR-007: OpenCode AI connector config
**Status:** Accepted  
**Decision:** `opencode.json` uses the same MCP servers (`mcp-searxng`, `playwright`).  
**Rationale:** User requested the AI connectors match the OpenCode configuration.  
**Consequences:** Requires `mcp-searxng` and `@playwright/mcp` to be available.

## ADR-008: Local artifact storage only
**Status:** Accepted  
**Decision:** Artifacts stored in a configurable local directory (`ARTIFACT_DIR`).  
**Rationale:** Simplest approach; "do not introduce unnecessary infrastructure."  
**Consequences:** No cloud storage, no CDN, single-node file access.

## ADR-009: No authentication (single-user local)
**Status:** Accepted  
**Decision:** No login/sessions/access control in the first release.  
**Rationale:** The app is a local workbench for a single user. Auth can be added later if multi-user is needed.  
**Consequences:** No user isolation; not suitable for multi-tenant deployment without changes.

## ADR-010: Daily target default 50, fully configurable
**Status:** Accepted  
**Decision:** `DEFAULT_DAILY_TARGET=50` as initial default, editable via settings and campaign configuration. Not a hard cap.  
**Rationale:** Product requirement — target is a planning target, not a guarantee.
