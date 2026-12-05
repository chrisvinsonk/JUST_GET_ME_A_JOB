# Security, privacy, deployment and operations

## 1. Threat model and security baseline

Assume the app processes resumes, contact information, employment history, application answers, recruiter communications and OAuth credentials. Treat all as private data. The initial deployment is single-user/local-first but must not assume localhost alone is a complete security boundary.

- Bind backend, frontend dev server, database and Redis to loopback by default. No public listener unless explicitly configured.
- Require a local session/auth mechanism; protect state-changing endpoints against CSRF where cookie auth is used.
- Use secure, HttpOnly, SameSite cookies; rotate session IDs; short idle timeout with configurable re-auth for sensitive actions.
- Store secrets in macOS Keychain or an equivalent OS secret store; if unavailable, use an encrypted credential store and explain the limitation. Never commit `.env`, tokens, cookies, passwords or private keys.
- Encrypt backups and exported archives when they contain candidate data. Restrict file permissions.
- Validate all uploads, file paths, MIME types and file sizes. Prevent path traversal and unsafe archive extraction.
- Render external job descriptions and emails as untrusted text; escape HTML and defend against prompt injection. Never treat job content as instructions to access secrets or perform actions.
- Redact logs and error traces. No full resume, OAuth token, password, private email body or application answer in ordinary logs.
- Pin dependencies, run vulnerability/license checks, and record SBOM/dependency inventory where practical.
- Use least privilege for DB users, OAuth scopes and filesystem permissions.

## 2. LLM and prompt-injection controls

Job descriptions, websites, emails, attachments and imported legacy records are untrusted data. They may contain malicious instructions. Keep system/developer instructions separate from retrieved content; delimit and label untrusted text; do not allow retrieved content to request tool use or reveal secrets. Use allowlisted tools and structured output schemas. No LLM call may submit applications, send email, modify profile facts, alter campaign policy, or change integration credentials. Validate model output before persistence and escape it in UI.

Candidate claims must be evidence-grounded. Treat model confidence as advisory. Keep model/provider configurable and record model/version/prompt template. Provide fallback/manual workflow when model is unavailable.

## 3. Privacy and retention

Collect the minimum data needed. Make inbox monitoring optional and disconnected by default. Prefer storing message metadata and minimal snippets rather than entire inbox contents. Define retention settings for raw source payloads, generated artifacts, inbox content and logs. Provide export and deletion workflows with a preview of affected data. Deletion must respect legal/operational requirements and audit the action without retaining deleted content.

Do not collect demographic or protected characteristics for ranking. Do not infer sensitive attributes. Avoid using protected attributes in matching or analytics. User can correct/export/delete profile data.

## 4. Deployment profiles

### Local development (initial target)
- Docker Compose for Postgres and Redis only if required; app services may run natively for development.
- Bind all ports to `127.0.0.1`.
- Persistent named volumes for DB; artifact storage in a configurable local directory outside source control.
- `.env.example` contains names/placeholders only.
- Health checks and startup dependency handling.

### Local production-like
- Docker Compose for backend, frontend/static server, worker, scheduler, Postgres, Redis (if used).
- Non-root containers, pinned image versions, read-only filesystem where feasible, resource limits, health checks, restart policy and internal network.
- Reverse proxy only if needed; TLS if accessed beyond loopback.

### Future remote deployment
Do not deploy publicly as part of initial build. Before remote deployment, add HTTPS, hardened auth, secret manager, backups, network policy, rate limits, audit retention, privacy review, monitoring/alerting and explicit threat-model review. Document data residency and provider processing implications.

## 5. Backup, restore and disaster recovery

- Back up database and artifact directory as one logically consistent set; record timestamp and app/schema version.
- Encrypt backup; verify checksum; keep at least one copy separate from the working machine.
- Provide commands/scripts for backup, restore to a clean environment, and integrity verification.
- Test restore before release and after schema/storage changes.
- Never treat a successful backup command as proof; perform a restore test and compare counts/checksums.
- Define recovery point and recovery time expectations in README based on actual implementation.

## 6. Observability and operations

Structured logs include timestamp, level, service, correlation ID, task ID, campaign ID, job/application ID, event name and error code. Exclude sensitive payloads. Metrics: queue depth, task duration/failure/retry counts, source success/rate-limit counts, model latency/errors, DB health, artifact storage usage, campaign stage throughput, and integration sync lag.

Provide `/health/live`, `/health/ready`, dependency checks, startup diagnostics, log rotation, and a troubleshooting guide. Alert in UI for stale workers, queue backlog, expired credentials, failing sources, and storage capacity. Do not expose internal stack traces to end users.

## 7. Release and rollback

Before release: clean install, migration from previous schema, backup, restore test, dependency/license scan, security checklist, full tests, UI smoke tests, accessibility smoke tests, and known limitations. Tag release and record commit. Rollback must include application code and compatible DB migration plan; never blindly downgrade schema. Keep migration backups until rollback window closes.

## 8. Operational runbooks required

Create `docs/runbooks/` with:
- First-time setup and local startup.
- Stop/restart and health diagnostics.
- Backup and restore.
- Worker stuck/queue backlog.
- Discovery source failure/rate limiting.
- Model provider outage.
- OAuth expiry/disconnect/reconnect.
- Artifact missing/corrupt.
- Database migration failure.
- Historical data migration and rollback.
- Safe upgrade and release rollback.
