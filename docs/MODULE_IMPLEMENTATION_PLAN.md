# Module-by-module implementation plan

Build in vertical slices. Do not start by implementing every integration at once. First make the core data model and one end-to-end path work.

## Phase 0 — Repository reconnaissance and integration audit

### Module 0.1: Previous system inspection
1. Inspect repository root, package manifests, app entry points, backend/frontend layout, database, migrations, tests, scripts, and documentation.
2. Identify exact code boundaries for discovery, matching, and resume generation.
3. Trace imports transitively until each subsystem's required internal dependencies are understood.
4. Record current commit hash and working-tree status.
5. Inspect LICENSE, NOTICE, copyright headers, dependency licenses, and any source-specific restrictions.
6. Identify secrets/config files and explicitly exclude them from copying.
7. Run the existing test suite and record baseline.
8. Produce `docs/REUSE_AUDIT.md` with file lists, interfaces, dependencies, test results, and license conclusion.
9. If the license is absent, unclear, or incompatible, stop before integrating and ask the user.

### Module 0.2: New project bootstrap
1. Create the project directory; never overwrite or rename the source checkout.
2. Initialize a new Git repository if appropriate.
3. Create independent backend/frontend skeleton based on inspected conventions.
4. Add `.gitignore`, `.env.example`, README, notices, formatting/linting, and test configuration.
5. Add Docker Compose for local development.
6. Verify the new project runs independently without importing from the source checkout.

Exit criteria: source remains unchanged; new project boots; license/integration decision is documented.

## Phase 1 — Integrate the three selected subsystems

### Module 1.1: Job discovery integration
1. Integrate discovery subsystem and only its required internal dependencies, as-is.
2. Preserve source files, license headers, configuration, and behavior.
3. Add a thin adapter in the new app.
4. Map discovery output to canonical `Job` records.
5. Store source provenance and retrieval timestamps.
6. Add contract tests comparing adapter output with original subsystem output on fixtures.
7. Do not rewrite source logic or introduce new hard-coded source restrictions.

### Module 1.2: Intelligent matching integration
1. Integrate matching subsystem and required dependencies, as-is.
2. Preserve scoring prompts, model selection behavior, parsers, and scoring logic.
3. Wrap it with an adapter.
4. Store raw score output and normalized score dimensions.
5. Ensure the UI shows low scores rather than filtering them out.
6. Remove no code from the integrated subsystem; instead ensure the new orchestration layer does not impose a minimum score gate.
7. Test score ordering, missing data behavior, and model failure handling.

### Module 1.3: Resume generation integration
1. Integrate resume generation subsystem and required dependencies, as-is.
2. Preserve templates and generation behavior.
3. Wrap it with an adapter.
4. Feed only verified candidate profile facts and the target job description.
5. Add an external claim-validation pass: every factual resume claim must map to a verified profile fact.
6. Save artifact metadata and checksum.
7. Add regression fixtures for representative resumes and jobs.

Exit criteria: three integrated subsystems work in the new project and pass contract tests. Any modifications required inside integrated code are separately documented and require approval.

## Phase 2 — Domain model and persistence

### Module 2.1: Database and migrations
1. Configure PostgreSQL and SQLAlchemy (or the existing project's ORM if suitable).
2. Create migrations for candidate profile, jobs, sources, campaigns, applications, artifacts, contacts, messages, events, settings, and review queue.
3. Add indexes for canonical URL, ATS requisition ID, company/title/location, status, and timestamps.
4. Add unique constraints/idempotency keys to prevent duplicate records.
5. Add seed data using synthetic examples only.
6. Implement backup/export and restore tests.

### Module 2.2: Canonical domain services
1. Define Pydantic/domain schemas.
2. Implement job normalization.
3. Implement deduplication and merge rules.
4. Implement state machine for application status.
5. Implement event/audit service.
6. Add unit tests for transitions and duplicate handling.

## Phase 3 — Campaign orchestration and target

### Module 3.1: Campaign configuration
1. UI lets user set target count, time window, locations, roles, seniority, work mode, sources, and channels.
2. Target can be changed without code edits.
3. Store campaign configuration snapshot for reproducibility.
4. Display target, prepared, reviewed, user-confirmed submitted, and remaining.
5. Add pause/resume/cancel.
6. Never count a draft as a submission.

### Module 3.2: Queue orchestration
1. Create durable task queue.
2. Process jobs through discovery, normalization, matching, and preparation.
3. Use bounded concurrency and source-specific rate limits.
4. Make tasks idempotent and retry transient failures with backoff.
5. Put permanent failures into an error queue with reason.
6. Allow user to retry individual items.
7. Keep campaign running even when one source or model fails.

## Phase 4 — Application packet and review experience

### Module 4.1: Application packet builder
1. Combine job, match explanation, tailored resume, optional cover letter, and application instructions.
2. Extract required application fields when available.
3. Generate suggested answers only from verified profile facts.
4. Mark unknown answers as `needs_user_input`.
5. Include source links and last-checked time.
6. Render a complete review page.

### Module 4.2: ATS/company portal adapters
1. Start with one or two ATS types actually present in discovered jobs.
2. Check official API/documentation and terms before implementation.
3. Implement adapter interface and capability declaration.
4. Where no permitted API exists, open the job/application URL and provide a browser-assisted checklist.
5. Do not bypass CAPTCHA, MFA, login walls, or access controls.
6. Do not auto-submit. User performs final submission on the platform.
7. Add a `Mark submitted` action requiring user confirmation.
8. Store timestamp, channel, job URL, resume version, and optional confirmation evidence.
9. Add synthetic end-to-end tests; do not test by submitting real applications.

### Module 4.3: Human review queue
1. Show job details and score rationale.
2. Show resume preview and downloadable artifact.
3. Show proposed answers and unknown fields.
4. Show application destination.
5. Provide actions: edit, regenerate, open application, mark submitted, skip, save for later.
6. Require an explicit click for each external action.
7. Preserve user edits and approval history.

## Phase 5 — Email applications and organization nudges

### Module 5.1: Email application drafts
1. Determine whether the listing explicitly accepts email applications.
2. Obtain recipient from job listing or user-supplied contact; never invent one.
3. Generate personalized subject and body.
4. Attach the correct tailored resume.
5. Validate recipient, attachment, and job identity.
6. Create provider draft or open a local email draft.
7. User reviews and sends.
8. User marks sent or provider integration records sent state with explicit authorization.
9. Store message/thread ID and audit event.

### Module 5.2: Post-application nudge
1. Trigger only after user confirms platform application submission.
2. Offer one relevant organization contact, if a legitimate public contact is available.
3. Show provenance for contact details.
4. Draft a concise note stating the user applied for the exact role.
5. Avoid generic mass outreach and repeated messages.
6. User edits and sends.
7. Track the nudge separately from the application.

### Module 5.3: Contact discovery
1. Prefer contacts explicitly listed on the job page or company careers page.
2. Allow user-entered contact details.
3. If public web research is used, store source URL and date checked.
4. Do not infer or generate email addresses from naming patterns.
5. Never collect private or restricted contact data.

## Phase 6 — Follow-ups and response monitoring

### Module 6.1: Follow-up scheduler
1. Default to five calendar days after confirmed application date.
2. Make interval configurable globally and per campaign.
3. Exclude applications with a reply, rejection, interview, withdrawal, or existing follow-up.
4. Create a review-queue draft.
5. Allow edit, snooze, dismiss, and mark sent.
6. Do not auto-send.

### Module 6.2: Inbox integration (optional, permission-gated)
1. Discover and implement Gmail integration only after user configures OAuth.
2. Request least-privilege scopes; explain scopes.
3. Match replies using thread IDs and known recipient/application metadata.
4. Classify with structured output and confidence.
5. Low-confidence matches require user confirmation.
6. Preserve links to original message/thread.
7. Provide disconnect and data deletion controls.

## Phase 7 — Dashboard and analytics

### Module 7.1: Command center
1. Show daily target and progress.
2. Show new jobs, review queue, prepared packets, confirmed applications, replies, and follow-ups.
3. Show campaign health and source errors.
4. Include pause/resume controls.
5. Do not use vanity metrics that confuse drafts with submissions.

### Module 7.2: Job explorer
1. Search/filter/sort all discovered jobs.
2. Display score and score explanation.
3. Allow low-score jobs to remain visible.
4. Display hard eligibility flags separately.
5. Show duplicate/source provenance.

### Module 7.3: Application tracker
1. Table and Kanban views.
2. Filters by company, role, score, date, source, channel, status.
3. Timeline of events and communications.
4. Resume and message artifact links.
5. Export CSV.

### Module 7.4: Weekly learning report
1. Aggregate funnel conversion.
2. Segment by source, role, location, score band, channel, resume variant.
3. Include sample sizes and uncertainty warnings.
4. Generate recommendations, not automatic policy changes.
5. User approves each proposed adjustment.

## Phase 8 — Hardening and release

1. Add unit, integration, adapter contract, and UI end-to-end tests.
2. Test retries, duplicate discovery, worker restarts, DB restarts, expired credentials, and model outages.
3. Add security review for secrets, OAuth, local network exposure, and file paths.
4. Add backup/restore runbook.
5. Add setup guide and troubleshooting.
6. Run accessibility and responsive UI checks.
7. Run full regression suite.
8. Produce a release checklist and known limitations.
