# Architecture — just get me a job

## 1. Architecture principles

1. **Reuse before rewrite:** the three designated subsystems are integrated as-is, subject to license compatibility.
2. **Anti-corruption layer:** adapters translate reused subsystem inputs/outputs into the new canonical domain model.
3. **Assisted execution:** prepare and orchestrate; user performs every final submit/send action.
4. **Configurable throughput:** target count is user-configurable and independent of match-score thresholds.
5. **No false claims:** generated material must be grounded in verified candidate facts.
6. **Idempotency:** rerunning a campaign must not create duplicate jobs, application records, or outreach drafts.
7. **Observable workflows:** every stage has status, timestamps, errors, and audit events.
8. **Replaceable integrations:** discovery, ATS, email, LLM, and storage providers are adapter-based.
9. **Local-first:** initially run on the user's laptop with a path to server deployment.
10. **License compliance:** preserve original license notices and attribution for copied code.

## 2. High-level component diagram

```mermaid
flowchart TB
    UI[React Web UI] --> API[FastAPI API]
    API --> AUTH[Local Single-user Auth / Session]
    API --> DB[(PostgreSQL)]
    API --> REDIS[(Redis Queue)]
    API --> STORAGE[Artifact Storage]

    REDIS --> WORKER[Background Worker]
    WORKER --> DISC[Discovery Adapter]
    WORKER --> MATCH[Matching Adapter]
    WORKER --> RESUME[Resume Adapter]

    WORKER --> NORMALIZE[Normalization & Deduplication]
    WORKER --> PACKET[Application Packet Builder]
    WORKER --> ATS[ATS / Browser Assist Adapters]
    WORKER --> EMAIL[Email Draft Adapter]
    WORKER --> FOLLOW[Follow-up & Response Monitor]
    WORKER --> ANALYTICS[Weekly Analytics]

    ATS --> APPROVAL[User Review & Confirmation]
    EMAIL --> APPROVAL
    APPROVAL --> API
    API --> DB
```

## 3. Suggested repository structure

OpenCode must adapt this to the actual subsystem language/framework and existing conventions after inspection. This is a target logical structure, not permission to impose a full rewrite.

```text
<parent-directory>/
├── previous-system/                         # Existing checkout; do not damage
└── just-get-me-a-job/
    ├── README.md
    ├── LICENSE                         # New project's license, only after decision
    ├── THIRD_PARTY_NOTICES.md
    ├── .env.example
    ├── .gitignore
    ├── docker-compose.yml
    ├── backend/
    │   ├── app/
    │   │   ├── main.py
    │   │   ├── api/
    │   │   ├── core/
    │   │   ├── domain/
    │   │   ├── db/
    │   │   ├── services/
    │   │   ├── adapters/
    │   │   │   ├── career_ops/
    │   │   │   │   ├── discovery.py
    │   │   │   │   ├── matching.py
    │   │   │   │   └── resume.py
    │   │   │   ├── ats/
    │   │   │   ├── email/
    │   │   │   └── llm/
    │   │   ├── workers/
    │   │   └── tests/
    │   ├── migrations/
    │   └── pyproject.toml
    ├── frontend/
    │   ├── src/
    │   │   ├── app/
    │   │   ├── components/
    │   │   ├── features/
    │   │   │   ├── command-center/
    │   │   │   ├── jobs/
    │   │   │   ├── applications/
    │   │   │   ├── resume-studio/
    │   │   │   ├── outreach/
    │   │   │   ├── analytics/
    │   │   │   └── settings/
    │   │   └── lib/
    │   └── package.json
    ├── shared/
    │   └── schemas/
    ├── storage/
    │   ├── resumes/
    │   ├── application-packets/
    │   └── exports/
    ├── scripts/
    ├── docs/
    └── tests/
```

## 4. Reuse boundary

Create a `THIRD_PARTY_NOTICES.md` and a subsystem provenance document.

For each reused subsystem, record:
- Original source path and commit hash.
- Files copied.
- License and copyright notices.
- Dependencies and versions.
- Configuration/environment variables.
- Entry points and public interfaces.
- Any unavoidable changes (ideally none).
- Tests proving behavior remains equivalent.

Preferred layout options, chosen only after license and dependency review:
- Copy the subsystem into `backend/vendor/career_ops/<subsystem>/` if the code is cohesive and license permits.
- Or copy the minimum self-contained package plus its required internal modules.
- Do not import from the mutable sibling checkout at runtime. The new project must be independently runnable after creation.
- Do not duplicate unrelated features or secrets.
- Do not change upstream source in place.

If the license does not permit the intended copying, stop and report the issue. Offer a clean-room reimplementation based on observed behavior/interfaces only if legally appropriate; do not silently proceed.

## 5. Service boundaries

### API layer
Thin HTTP endpoints, request validation, auth/session, response serialization. No business logic embedded in route handlers.

### Domain layer
Canonical entities, enums, validation rules, state transitions, policy evaluation, and domain events.

### Orchestration layer
Coordinates discovery → normalization → matching → preparation → review queue. Use deterministic workflow code for predictable operations; use LLMs only for bounded reasoning tasks.

### Reused subsystem adapters
Wrap existing subsystem functionality without changing internal logic. Include contract tests.

### ATS adapters
Each adapter implements capabilities such as:
- `discover_jobs()`
- `get_application_requirements(job)`
- `prepare_application(job, candidate_profile, resume_artifact)`
- `open_application_context(job, packet)`
- `parse_submission_evidence(...)` where permitted

No adapter exposes an unattended `submit()` operation in the initial product. A browser can be opened at the relevant form; the user completes final submission.

### Email adapters
- Create a draft in configured provider or open a `mailto:`/local draft workflow.
- Attach the selected resume.
- Store provider draft/thread IDs where available.
- Do not send without explicit per-message confirmation.

### Storage
PostgreSQL for structured state; local filesystem for generated artifacts. Store relative paths and checksums in DB. Make storage root configurable.

## 6. Suggested API surface

- `GET/PUT /api/profile`
- `POST /api/campaigns`
- `GET /api/campaigns/{id}`
- `POST /api/campaigns/{id}/run-discovery`
- `POST /api/campaigns/{id}/pause`
- `POST /api/campaigns/{id}/resume`
- `GET /api/jobs`
- `GET /api/jobs/{id}`
- `POST /api/jobs/{id}/shortlist`
- `POST /api/jobs/{id}/prepare`
- `GET /api/applications`
- `GET /api/applications/{id}`
- `POST /api/applications/{id}/mark-submitted`
- `POST /api/applications/{id}/create-email-draft`
- `POST /api/applications/{id}/create-nudge-draft`
- `POST /api/applications/{id}/mark-email-sent`
- `POST /api/applications/{id}/snooze-follow-up`
- `GET /api/review-queue`
- `POST /api/review-items/{id}/approve`
- `POST /api/review-items/{id}/dismiss`
- `GET /api/analytics/weekly`
- `GET/PUT /api/settings`

All mutating endpoints require validation and an audit event. Any future endpoint that sends or submits externally must require a separate explicit user confirmation and idempotency key.

## 7. Deployment topology

Initial local deployment:
- Frontend served locally.
- FastAPI backend.
- PostgreSQL.
- Redis.
- Worker process.
- Local artifact directory.
- Optional browser automation process controlled by the user.

Docker Compose should expose only localhost by default. Do not expose the database, Redis, or admin endpoints publicly. Include health checks, persistent volumes, migrations, and backup instructions.

## 8. Observability

- Structured logs with correlation IDs.
- Campaign/job/application IDs in worker logs.
- No secrets or full email bodies in routine logs.
- Job-stage counters and latency.
- Retry count and terminal failure reason.
- Audit log for user approval and confirmation.
- Health endpoints for API, DB, Redis, and worker.
