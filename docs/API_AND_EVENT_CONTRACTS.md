# API, event and persistence contracts

These are logical contracts, not a mandate to implement every endpoint before the vertical slice. Use OpenAPI for HTTP and versioned schemas for worker events. Adapt naming to repository conventions while preserving semantics. All endpoints require local authentication/session protection even in single-user mode.

## 1. API conventions

- Prefix: `/api/v1`.
- JSON request/response; UUID identifiers; UTC ISO-8601 timestamps.
- Pagination: cursor-based for jobs/events/messages; bounded page size.
- Errors: `{ "error": { "code": "...", "message": "...", "retryable": false, "correlation_id": "...", "details": {} } }`.
- Use optimistic concurrency (`version` or `If-Match`) for editable packets/profile/settings.
- Mutating requests accept an `Idempotency-Key` header.
- Never return credentials, tokens, raw secrets or unnecessary personal data.

## 2. Core endpoints

### Profile
- `GET /profile` — current profile and version.
- `PUT /profile` — update user-editable fields; creates a new version.
- `GET /profile/facts` — evidence ledger with verification state.
- `POST /profile/facts/{fact_id}/verify` — explicit user verification.

### Campaigns
- `POST /campaigns` — create draft campaign.
- `GET /campaigns` / `GET /campaigns/{id}` — list/detail with stage counts.
- `PATCH /campaigns/{id}` — update config/version.
- `POST /campaigns/{id}/start|pause|resume|cancel` — lifecycle transitions.
- `GET /campaigns/{id}/tasks` — task status and errors.

### Jobs and matching
- `GET /jobs` — filter, sort, cursor paginate.
- `GET /jobs/{id}` — canonical job plus source provenance.
- `POST /jobs/{id}/shortlist` — user shortlist action.
- `POST /jobs/{id}/assess` — request/retry assessment.
- `GET /jobs/{id}/assessments` — assessment history.
- `POST /jobs/{id}/merge-review` — resolve possible duplicate; requires explicit selected canonical record.

### Packets and review
- `POST /jobs/{id}/prepare` — create application packet; idempotent by job/profile/template version.
- `GET /applications/{id}/packet` — packet and artifact metadata.
- `PATCH /applications/{id}/packet` — user edits; increments packet version and invalidates prior approval.
- `POST /applications/{id}/approve-packet` — approve this exact packet version for user action, not submission.
- `POST /applications/{id}/open-application` — record page handoff; does not change to submitted.
- `POST /applications/{id}/confirm-submitted` — explicit user confirmation with channel/date/evidence.
- `POST /applications/{id}/skip` — skip with optional reason.

### Email and outreach
- `POST /applications/{id}/email-draft` — create local/provider draft only.
- `POST /applications/{id}/nudge-draft` — create organization nudge draft after confirmed platform application.
- `POST /messages/{id}/confirm-sent` — user confirmation; no sending operation.
- `PATCH /messages/{id}` — edit/snooze/dismiss.

### Follow-up and inbox
- `GET /follow-ups` — due/upcoming list.
- `POST /applications/{id}/follow-up-draft` — draft only.
- `POST /integrations/gmail/connect/start` — OAuth initiation after user action.
- `POST /integrations/gmail/disconnect` — revoke local connection and clear tokens.
- `POST /inbox/sync` — read-only sync request.
- `POST /inbox/messages/{id}/confirm-match` — user resolves uncertain match.

### Migration, audit, settings, health
- `GET /migration/inventory` — inventory report.
- `POST /migration/dry-run` — dry-run only; requires report ID.
- `POST /migration/import` — disabled until explicit approval record exists.
- `GET /migration/reports/{id}` — reconciliation.
- `GET /audit-events` — paginated audit events.
- `GET/PUT /settings` — validated settings.
- `GET /health/live`, `/health/ready`, `/health/dependencies` — distinct liveness/readiness/dependency status.

## 3. Domain events

Use a transactional outbox or equivalent to avoid DB/event divergence. Event envelope:

```json
{
  "event_id": "uuid",
  "event_type": "job.normalized",
  "schema_version": 1,
  "occurred_at": "ISO-8601 UTC",
  "correlation_id": "uuid",
  "causation_id": "uuid|null",
  "actor": "system|user|integration",
  "aggregate_type": "Job",
  "aggregate_id": "uuid",
  "payload": {}
}
```

Initial event catalog:
- `campaign.created`, `campaign.started`, `campaign.paused`, `campaign.resumed`, `campaign.completed`, `campaign.failed`.
- `discovery.batch_started`, `discovery.batch_completed`, `discovery.source_failed`.
- `job.discovered`, `job.normalized`, `job.updated`, `job.possible_duplicate`, `job.merged`.
- `match.requested`, `match.completed`, `match.failed`.
- `packet.preparation_started`, `packet.prepared`, `packet.validation_failed`, `packet.edited`, `packet.approved`.
- `application.page_opened`, `application.submission_confirmed`, `application.status_changed`, `application.skipped`.
- `message.draft_created`, `message.edited`, `message.sent_confirmed`, `message.received`, `message.matched`.
- `followup.scheduled`, `followup.suppressed`, `followup.draft_created`, `followup.dismissed`.
- `integration.connected`, `integration.disconnected`, `integration.sync_failed`.
- `migration.inventory_created`, `migration.dry_run_completed`, `migration.import_started`, `migration.import_completed`, `migration.reconciliation_failed`.

Consumers must tolerate duplicate delivery and out-of-order arrival. Use aggregate version/occurred timestamp and idempotent handlers. Do not use event arrival order alone to overwrite a newer user-confirmed state.

## 4. Persistence requirements

Recommended logical tables (adapt to actual ORM):
- `candidate_profiles`, `candidate_profile_versions`, `candidate_facts`, `candidate_fact_evidence`.
- `campaigns`, `campaign_config_versions`, `campaign_runs`, `workflow_tasks`, `task_attempts`.
- `jobs`, `job_sources`, `job_field_provenance`, `job_possible_duplicates`.
- `match_assessments`, `match_assessment_facts`.
- `applications`, `application_status_history`, `application_packets`.
- `artifacts`, `artifact_claims`, `contacts`, `contact_evidence`, `messages`, `message_events`.
- `review_queue_items`, `follow_up_schedules`, `inbox_messages` (metadata/minimized content only).
- `integrations`, `audit_events`, `outbox_events`, `notifications`, `app_settings`.
- `migration_runs`, `migration_records`, `migration_artifact_manifest`, `migration_reconciliation`.

Use foreign keys and indexes. Enforce uniqueness for source-native job identity, idempotency keys, active application per candidate/job, and active follow-up per application. Soft-delete only where product behavior requires it; retain audit events. Use migrations for every schema change. Store artifact bytes in filesystem/object storage, metadata/checksum in DB. Never store generated file bytes as unbounded DB blobs unless a documented tradeoff justifies it.

## 5. State transition invariants

- `page_opened` is not `submitted`.
- `packet_approved` is approval of a specific packet version, not approval to auto-submit.
- Application submitted state requires user confirmation or strong, explicitly authorized provider evidence; default is user confirmation.
- Message draft/provider draft is not sent.
- A nudge cannot be drafted until platform submission is confirmed.
- A follow-up cannot be drafted if a reply/status change suppresses it.
- Editing an approved packet invalidates approval.
- A duplicate task/event cannot duplicate business effects.
- Historical imported status is preserved as legacy provenance and mapped to current state with a documented mapping; do not rewrite original status text.
