# Subsystem specifications — implementation contracts

This document defines the expected behavior of every subsystem. It is deliberately implementation-oriented. OpenCode must reconcile it with the inspected previous system codebase and document any unavoidable deviations before coding. Do not infer undocumented behavior from names alone.

## 0. Cross-subsystem contract

Every subsystem must expose: purpose, inputs, outputs, persistence effects, emitted events, retry policy, timeout, idempotency key, observability fields, user-visible failure state, and tests. Keep domain logic out of UI components and HTTP route handlers. Use typed schemas at boundaries. Persist timestamps in UTC; render in the user's configured timezone. Store original source payloads only when permitted and minimize/redact them.

Canonical processing envelope:

```json
{
  "task_id": "uuid",
  "campaign_id": "uuid",
  "job_id": "uuid|null",
  "correlation_id": "uuid",
  "idempotency_key": "string",
  "attempt": 1,
  "created_at": "ISO-8601 UTC",
  "payload_version": 1
}
```

All workers must be safe under at-least-once delivery. A retry must not create a second canonical job, application, artifact version, email draft, nudge, or follow-up. Persist task state transitions and structured errors. Distinguish retryable errors (timeouts, transient provider errors, rate limits) from permanent errors (invalid configuration, unsupported platform, invalid data, permission denied). Use bounded exponential backoff with jitter and a maximum attempt count; never retry a user-action-required state automatically.

## 1. Integrated packages and adapters

### Discovery adapter

Responsibilities: invoke the copied discovery subsystem; translate its native result into `RawDiscoveredJob`; retain source identity and retrieval metadata; report per-source errors without losing successful results.

Input: campaign source configuration, query/filter snapshot, cursor/checkpoint if supported.

Output per record: source name, source-native job ID, source URL, title, employer, location, description, posted date, employment type, work mode, application URL/method/contact if explicitly present, raw provenance reference, retrieved timestamp. Unknown fields remain null; never synthesize them.

Adapter contract: `discover(request) -> DiscoveryBatch`; `health() -> AdapterHealth`; `capabilities() -> DiscoveryCapabilities`. If the copied code has no clean interface, make the smallest wrapper possible outside the copied files. Capture paging, rate-limit, timeout and partial-result semantics. Do not change source behavior to make the wrapper easier.

### Matching adapter

Input: canonical job snapshot + candidate profile version + explicit matching context.

Output: original raw score/result, normalized score (if possible), dimension scores, strengths, gaps, hard eligibility flags, rationale, model/provider metadata, evaluation timestamp. Preserve the native score exactly; normalized score is supplemental. Do not impose a score cutoff. A missing score is `unscored`, not zero. Separate hard eligibility flags (e.g. mandatory work authorization mismatch) from preferences and ranking.

Contract: `assess(job, profile_version) -> MatchAssessment`; `assess_batch(...)`; `health()`. Record prompt/model/version/config identifiers where available. Adapter tests must prove score/result fidelity against fixtures.

### Resume adapter

Input: verified candidate profile version, canonical job, optional selected template and user instructions.

Output: generated source document, rendered artifact(s), generation metadata, list of claims/fact references if available. The adapter must not silently alter copied templates or internal logic.

External validation service compares every factual statement in output against verified profile facts. Claims without support are flagged and cannot be represented as verified. The user may edit; retain immutable generated and edited versions. Contract: `generate(request) -> ResumeGenerationResult`; `health()`.

### Reuse isolation

Integrate only after explicit user approval and legal review. Record upstream commit, source paths, integrated file hashes, license, notices, dependency versions and transitive internal imports in `SUBSYSTEMS_MANIFEST.md`. A source hash comparison should detect later accidental edits. No runtime dependency on external checkout.

## 2. Job normalization, identity and deduplication

Pipeline: raw record → validate → normalize → identify → merge/attach source → persist → emit `job.discovered` or `job.updated`.

Normalization rules:
- Trim and normalize whitespace; preserve original title/description in provenance.
- Canonicalize URLs by removing known tracking parameters only; preserve meaningful requisition identifiers and query parameters.
- Normalize employer aliases only with explicit alias records; do not merge merely similar company names.
- Normalize location/work-mode into controlled enums while preserving source text.
- Parse dates conservatively; preserve raw date and parsing confidence.
- Do not infer salary, seniority, employment type or application email.

Identity priority: (1) source + stable external requisition ID; (2) canonical ATS requisition URL/ID; (3) canonical URL; (4) conservative composite employer + title + location + description similarity. Fuzzy match must create a reviewable candidate duplicate, not silently merge when confidence is ambiguous.

Merge policy: retain one canonical Job; maintain `JobSource` rows for every source observation; retain first-seen, last-seen, source-specific timestamps and raw payload references. Prefer non-empty, newer, higher-confidence values, but preserve field provenance and do not overwrite a verified user correction with scraped data. Every merge is auditable and reversible.

Tests: URL variants, requisition IDs, employer aliases, same-title different-location roles, reposted jobs, missing fields, fuzzy ambiguity, user-corrected fields, repeat runs.

## 3. Candidate profile and evidence ledger

Profile fields are user-editable and versioned. Each fact has: fact ID, category, normalized value, source/evidence, verification status (`unverified`, `user_confirmed`, `document_verified`), valid-from/to if applicable, created/updated timestamps. Sensitive fields should be optional and only collected when required for a specific workflow. Provide a field-level provenance view.

Generated resume, cover letter, email, and application answers must reference profile version and evidence IDs. If the system cannot link a claim to evidence, mark it `needs_user_confirmation` or omit it. User edits are not automatically promoted into verified profile facts. A separate explicit action may save a user-confirmed fact.

## 4. Campaign manager and orchestration engine

Campaign configuration: editable target count; role/title terms; locations; work modes; seniority; employment types; source selection; date window; application channels; exclusions; optional salary preferences; concurrency and run schedule. Persist an immutable config snapshot for each run. Changing a campaign while running creates a new config version and applies only to not-yet-started tasks unless user chooses otherwise.

Lifecycle: `draft → queued → running ↔ paused → completed | cancelled | failed`. Paused/cancelled campaigns stop scheduling new tasks; in-flight tasks reach a safe checkpoint. Resume reuses idempotency keys. A campaign can be completed with fewer unique suitable jobs than its target; show the shortfall and source coverage rather than inventing results.

Pipeline stages: discover → normalize/dedupe → assess → rank → eligibility review → prepare packet → human review. Each stage has independent task state and retry behavior. Do not generate a packet for a job already applied to unless user explicitly requests it. A daily target is a planning objective, not an automatic submit count or hard cap.

Fairness/quality: avoid optimizing only for high match scores; allow user to inspect lower-ranked results. Provide transparent reasons for ranking and hard flags. Never hide a job solely due to low score.

## 5. Application packet builder and review queue

Packet includes job snapshot, source links, match score/rationale/gaps, eligibility flags, tailored resume, optional cover letter, suggested answers, unknown required fields, recipient/contact evidence if email route, application URL, preparation timestamp, profile version, and artifact checksums.

Review queue item states: `needs_review`, `in_review`, `approved_for_user_action`, `action_opened`, `completed_by_user`, `skipped`, `snoozed`, `blocked`, `error`. Approval is scoped to a specific packet version. If resume, recipient, job details or message body changes after approval, invalidate approval and require review again.

Review screen must support: inspect source job; compare profile evidence; preview/download artifacts; edit content; regenerate with explicit instruction; inspect unknown questions; open application page; mark outcome; skip with reason. No bulk approval of external actions. Batch preparation is allowed; final submission/sending is per item.

## 6. ATS and company portal assistance

Define capability-based adapter interface rather than assuming all ATS behave alike: identify platform; parse public job/application URL; fetch permitted public requirements; open user-controlled browser context; map known form fields to suggestions; report unsupported fields; return handoff instructions. Adapter capability flags include `official_api`, `public_job_parse`, `form_prefill`, `browser_handoff`, `submission_evidence`.

Initial implementation should support only one or two ATS platforms selected after inspecting actual discovered jobs and verifying permitted access. Do not implement a generic bot that attempts to submit forms. No unattended submit method. Do not defeat CAPTCHA, MFA, anti-bot, login, rate limit or access restrictions. Browser automation may navigate or prefill only where permitted; pause for the user to inspect and complete final submit. Never store passwords/session cookies in application DB. Do not record a successful application because a page loaded or a button was clicked. User explicitly confirms completion and may optionally attach confirmation evidence.

## 7. Email application and outbound messages

Message lifecycle: `draft → ready_for_review → opened_in_provider | provider_draft_created → sent_confirmed | dismissed | failed`. Provider API sending capability must not be exposed in the initial release. If an integration reports provider draft creation, that is not sent. User sends manually and confirms, or an authorized read-only sync later detects a sent item with sufficient confidence.

Recipient policy: recipient must be explicitly listed by employer/job posting or supplied/verified by user. Never generate addresses from name/domain patterns. Show evidence URL and checked date. Validate that job listing accepts email applications before creating an email application draft. Confirm attachment path, MIME type, size and application-specific resume version. Use safe filenames. Avoid including sensitive profile data not required by the job.

Templates should be concise, individualized and factual. Persist prompt/template version and user edits. No mass outreach; one relevant contact by default. If the listing has no recipient, offer ATS or manual application route and mark email channel unavailable.

## 8. Organization contact and post-application nudge

This is a separate optional workflow, not an automatic consequence. Trigger only after a user-confirmed platform application. Contact relevance must be explainable (e.g. recruiter explicitly listed for role, talent acquisition contact on company careers page, or user-supplied contact). Persist source URL, source date, reason for relevance, and verification state. Do not scrape private profiles or infer personal emails.

Draft must accurately state that the user applied for the role and must not imply endorsement/referral. User reviews and sends. Deduplicate by application + contact + message purpose. Allow skip and suppression per company/contact.

## 9. Follow-up scheduler

Schedule from confirmed submission timestamp using five calendar days by default, in configured timezone. Persist original due date and timezone so later timezone changes do not silently shift existing schedules. Configurable global and campaign overrides. One active follow-up per application by default.

Suppress if a relevant reply, rejection, interview/assessment event, withdrawal, or user dismissal occurs before due time. If status is uncertain, flag for review instead of drafting automatically. Draft only; user sends. Support snooze, dismiss, edit, mark sent, and reschedule. Every scheduler run is idempotent.

## 10. Optional inbox response monitoring

Implement only after explicit provider connection and consent. Use minimum read-only scopes needed for matching; never request send scope in the initial release. Explain scopes before OAuth. Store refresh tokens only in OS keychain/secret store or encrypted credential store, never plaintext DB or logs. Provide disconnect, token revocation guidance, and deletion controls.

Matching sequence: exact provider thread ID → exact known sender + recipient + role/company context → subject/date heuristic. Assign confidence and evidence. Low confidence is a review item, not an automatic status update. Classify reply types with structured schema and preserve original message link/snippet. LLM classification must not auto-send responses or make commitments.

## 11. Analytics and weekly learning

Metrics: unique jobs discovered, eligible/flagged jobs, packets prepared, packets reviewed, platform applications confirmed, email applications confirmed, response rate, interview rate, rejection rate, time-to-response, follow-ups due, source yield, and score-band outcomes. Show denominator and sample size for every rate. Exclude incomplete/unknown outcomes from denominators and state the exclusion rule.

Weekly analysis may suggest changes to search filters, role mix, resume variants, outreach wording, or target. It must show supporting data, sample size, confidence/limitations, expected tradeoff and reversible setting diff. Never apply changes automatically. Avoid causal claims from small observational samples. User approves/rejects each recommendation.

## 12. Settings and integration management

Settings include daily target, timezone, follow-up interval, default channels, locations/roles, source enablement, concurrency/rate limits, model provider, artifact storage, privacy/retention, theme, and optional inbox connection. Secrets are entered through secure UI and stored in OS keychain/secret manager. Settings changes are audited. Provide test-connection, revoke/disconnect, export data, delete data, and reset local app controls with confirmation.

## 13. Notifications and audit trail

In-app notifications for campaign completion/failure, items awaiting review, follow-up due, inbox reply detected, migration warnings and integration expiry. Notifications must not expose full email bodies or sensitive candidate facts on lock screens by default.

Audit events include actor, action, entity, timestamp, correlation ID, before/after diff where safe, source, and outcome. Never log secrets, OAuth tokens, passwords, full private email bodies by default, or unredacted application answers. Audit log is append-only from application UI; corrections are compensating events.
