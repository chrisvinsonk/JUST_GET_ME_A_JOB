# MASTER OPENCODE PROMPT — BUILD “just get me a job”

You are OpenCode operating in the user's local workspace. The current workspace contains an existing cloned repository named `career-ops` (or a similarly named Career-Ops checkout). Your task is to create a **new, independent sibling project** named exactly:

`just-get-me-a-job`

The product's display name is exactly **just get me a job**.

This is a substantial engineering project. Work methodically, inspect before editing, document decisions, implement in phases, run tests, and keep the existing Career-Ops checkout safe.

## A. Read the project specification first

Read all files in this handoff pack:
- `README.md`
- `docs/PRODUCT_REQUIREMENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/MODULE_IMPLEMENTATION_PLAN.md`
- `docs/DATA_MODEL_AND_WORKFLOWS.md`
- `docs/TEST_PLAN_AND_ACCEPTANCE.md`
- `docs/PROJECT_ROADMAP.md`
- `docs/CAREER_OPS_DATA_MIGRATION.md`

If these files are not in the workspace, ask the user to extract/open the ZIP or provide the path. Do not invent missing requirements.

## B. Absolute workspace safety

1. Identify the current working directory and locate the Career-Ops checkout.
2. Confirm its Git root, branch, commit hash, and working-tree status.
3. Do not edit, delete, rename, reset, stash, or reformat files in the existing Career-Ops checkout.
4. Create `just-get-me-a-job` as a sibling directory in the same parent directory as Career-Ops.
5. If a directory with that name already exists, inspect it and ask before overwriting or deleting anything. Prefer continuing safely if it is clearly this project.
6. Do not copy `.env`, credentials, OAuth tokens, browser profiles, cookies, personal databases, logs containing private data, or generated user documents from Career-Ops.
7. Do not commit secrets or personal data.

## C. Mandatory license and reuse audit — do this before copying

The user explicitly wants these three subsystems reused from Career-Ops **as-is**:
1. Job discovery
2. Intelligent matching
3. Resume generation

First inspect the repository license, copyright notices, dependency licenses, and relevant files. Determine whether copying these components into a separate project is permitted and what notices/attribution must be preserved.

Create:
- `docs/CAREER_OPS_REUSE_AUDIT.md`
- `THIRD_PARTY_NOTICES.md`
- `docs/REUSE_MANIFEST.md`

The audit must list exact source paths, copied paths, commit hash, transitive internal dependencies, external dependencies, entry points, configuration, and test coverage.

**If the license is missing, ambiguous, or incompatible with copying/reuse, stop before copying and explain the issue to the user.** Do not assume that public GitHub availability means permission to copy. Ask the user how to proceed. Do not silently substitute a rewrite.

If reuse is permitted:
- Copy the three subsystems and their required internal dependencies into the new project.
- Preserve source files and behavior as-is, including copyright/license headers and notices.
- Do not refactor, rename internal functions, change prompts, alter scoring, change templates, or clean up copied code.
- Do not import them at runtime from the sibling Career-Ops directory. The new project must be independently runnable.
- Do not copy unrelated Career-Ops features.
- Build thin adapters/wrappers in the new project to translate to the new canonical schemas.
- If an unavoidable compatibility change inside a copied subsystem is discovered, stop and ask for approval before changing it. Prefer fixing the adapter.

Run Career-Ops baseline tests without modifying its files and record the results. Run tests for the copied subsystems in the new project.

## D. Product requirements — do not drift

The app is an **assisted-execution job application workbench**.

User decisions:
- Display name: `just get me a job`
- Execution mode: assisted execution.
- User must review and click final submit/send for every application and outbound email.
- Daily application target is configurable in the application whenever the user wants. Do not hard-code 50 as a fixed target or cap. You may use 50 as an initial default only if clearly editable.
- Support ATS/company platform applications and direct email applications.
- After a user confirms an ATS/platform application, the system can prepare a separate personalized email nudge to a relevant person at that organization.
- The user wants refined quantity: do not block jobs solely because the reused matcher gives a low score. Score controls ranking and prioritization, not a universal minimum eligibility gate.
- Keep hard eligibility conflicts separate and visible.
- Follow-up default: five calendar days after confirmed submission; configurable; draft only.
- Weekly analytics should learn from outcomes and suggest adjustments, but user approves changes.

The daily target is a target for application work, not a guarantee that 50 valid jobs will exist. Dashboard counts must distinguish discovered, prepared, awaiting review, and user-confirmed submitted.

## E. Safety, truthfulness, and platform rules

These are product requirements:
- Never invent or exaggerate candidate experience, skills, education, achievements, certifications, metrics, work authorization, or answers.
- Only use facts from the candidate's verified profile/resume. Unknown answers must be marked for user input.
- No unattended final application submission.
- No unattended email sending. A separate explicit user action is required for each outbound message.
- Do not bypass CAPTCHA, MFA, login challenges, rate limits, access controls, anti-bot systems, or platform restrictions.
- Respect job-board/ATS terms and applicable law. Prefer official APIs and documented permitted workflows.
- If a platform requires CAPTCHA/MFA or manual interaction, pause and hand control to the user.
- Do not fabricate recruiter addresses. Use job-posting contacts, public organization contacts, or user-provided contacts, and retain provenance.
- Prevent duplicate applications and repeated outreach by default.
- Do not mass-message unrelated employees. Default to one relevant contact per application.
- Keep an audit trail of generated content, user edits, approval, user-confirmed submission, and send status.

## F. Architecture and implementation approach

Use the architecture in `docs/ARCHITECTURE.md` and the detailed sequence in `docs/MODULE_IMPLEMENTATION_PLAN.md`.

Preferred stack, subject to inspection and reasoned adaptation:
- Backend: Python + FastAPI
- Frontend: React + TypeScript
- Database: PostgreSQL
- ORM/migrations: SQLAlchemy + Alembic, unless existing conventions justify an equivalent
- Background tasks: Redis + Celery (or a simpler durable worker if justified)
- Browser assistance: Playwright, visible and user-controlled
- AI orchestration: LangGraph only where multi-step reasoning/state is genuinely needed; deterministic services for ordinary workflows
- Model integration: provider abstraction supporting local and hosted models
- Local deployment: Docker Compose
- Artifact storage: local configurable directory

Do not introduce unnecessary infrastructure. Explain any material stack deviation in `docs/ARCHITECTURE_DECISIONS.md`.

## G. Required historical Career-Ops data migration

The user explicitly wants historical data from the running Career-Ops instance transferred into `just-get-me-a-job`, especially previously applied jobs and their application history. Treat this as a required workstream.

Read `docs/CAREER_OPS_DATA_MIGRATION.md` and implement the migration in a safe, auditable manner:
1. Inventory the actual running instance and identify database technology, schema, data directories, artifact storage, and all relevant historical records. Do not guess paths or database types.
2. Start with read-only inspection. Do not mutate the source.
3. Include historical jobs, applications, applied dates, statuses, match scores, resumes, cover letters, contacts, notes, messages/communication metadata, and meaningful campaign history where available.
4. Exclude secrets, tokens, cookies, credentials, caches, and unrelated private data.
5. Build a versioned export/import utility with inventory, export, validation, dry-run, import, verification, and report commands.
6. Preserve legacy IDs, timestamps, status values, provenance, and artifact bytes/checksums. Document status mappings.
7. Create and verify a source backup before any export/import operation that could affect consistency. Keep source data unchanged.
8. Run dry-run import into the new project and produce a reconciliation report.
9. **Before live export/import, ask the user to review the inventory, backup plan, field mappings, and dry-run results and obtain explicit approval.**
10. After import, verify counts, relationships, artifact checksums, and sample historical application timelines. Obtain user acceptance.
11. Do not mark migration complete while unresolved missing artifacts or count differences are unexplained.

Historical data migration is required for the first usable release. Do not leave it as a future enhancement.

## H. Required new modules

Implement all modules described in the specification, in this order:

### 1. Bootstrap and reuse
- Repository reconnaissance.
- License audit and provenance.
- Independent sibling project.
- Copy discovery, matching, resume generation as-is if legally permitted.
- Adapters and contract tests.

### 2. Domain and persistence
- Candidate profile with verified facts.
- Canonical job schema.
- Job source/provenance.
- Match assessments.
- Campaigns with editable target.
- Applications and status state machine.
- Resume/message artifacts.
- Contacts.
- Audit events.
- Review queue.
- Settings.
- Migrations, indexes, uniqueness constraints.

### 3. Job normalization and deduplication
- Canonical URL and ATS requisition ID matching.
- Company/title/location matching.
- Fuzzy description similarity as a secondary signal.
- Preserve source provenance and raw data safely.
- Idempotent repeated discovery.

### 4. Campaign engine
- Configurable target, filters, time window, locations, roles, seniority, work mode, sources, and channels.
- Start, pause, resume, cancel.
- Durable queue, retries, backoff, concurrency controls.
- Dashboard progress metrics.
- No false count of drafts as submissions.

### 5. Application packet builder
- Job summary and score rationale.
- Tailored resume from reused generator.
- Optional cover letter.
- Suggested form answers grounded in verified facts.
- Required-field checklist.
- Application URL and instructions.
- Artifact versioning and checksum.
- Review UI.

### 6. ATS/platform workflow
- Define adapter interface.
- Start with one or two ATS types actually found in discovered jobs.
- Check official API/docs and terms.
- If no permitted API, open the application page and provide a browser-assisted workflow.
- Never auto-submit.
- Do not bypass access controls/CAPTCHA/MFA.
- User confirms after submission.
- Persist confirmation and event history.

### 7. Email application workflow
- Only use an explicit recipient from the listing or user input.
- Generate individualized subject/body.
- Attach correct job-specific resume.
- Integrate provider draft creation if authorized; otherwise open a local mail draft.
- User reviews and sends.
- Track draft vs sent distinctly.
- Do not guess email addresses.

### 8. Post-application organization nudge
- Offered only after user confirms platform submission.
- Identify a relevant contact from legitimate public/user-provided sources.
- Store source provenance.
- Generate concise personalized message referencing exact role and truthful application status.
- One relevant contact by default.
- User sends; track separately.

### 9. Follow-ups
- Five-calendar-day default, configurable.
- Suppress when reply/status change exists.
- Draft only.
- Edit/snooze/dismiss/mark sent.
- No repeated automatic follow-up.

### 10. Inbox response monitoring
- Optional Gmail integration only after explicit OAuth setup and consent.
- Request least-privilege scopes.
- Match by thread, known address, role/company, with uncertainty handling.
- Classify replies into acknowledgement, recruiter response, rejection, interview, assessment, request for info, unrelated.
- Require user confirmation for low-confidence matches.
- Provide disconnect and data deletion.

### 11. Dashboard and analytics
Build a polished, usable UI with:
- Command Center
- Campaign configuration
- Job Explorer
- Review Queue
- Resume Studio
- Outreach Studio
- Application Tracker (table + Kanban)
- Follow-up Center
- Weekly Analytics
- Candidate Profile
- Settings/integrations

The UI should distinguish:
- Target
- Jobs discovered
- Unique jobs
- Scored jobs
- Prepared packets
- Awaiting review
- Platform applications user-confirmed
- Email applications user-confirmed
- Replies/interviews/follow-ups

### 12. Weekly learning
- Analyze source, role, location, score band, channel, resume version, response and interview conversion.
- Show sample sizes and uncertainty.
- Generate recommendations only; user approves profile/search/scoring changes.

## I. Development method

Do not attempt a giant one-shot code dump. Work in small, tested milestones.

For each milestone:
1. State what you inspected.
2. State what you will change.
3. Implement the smallest complete vertical slice.
4. Add/update tests.
5. Run tests, lint, type checks, and build.
6. Fix failures before moving on.
7. Update README and relevant docs.
8. Summarize files changed and remaining work.

Maintain:
- `docs/IMPLEMENTATION_STATUS.md` with checklist and current phase.
- `docs/DECISIONS.md` for significant decisions.
- `docs/KNOWN_LIMITATIONS.md`.
- `docs/CAREER_OPS_REUSE_AUDIT.md`.
- `docs/REUSE_MANIFEST.md`.

If a task is too large for one session, stop at a clean checkpoint and document exact next steps. Never claim a module is complete unless tests and acceptance criteria support it.

## J. Definition of done for first usable release

A local user can:
1. Create/edit a verified candidate profile.
2. Configure a daily target and search preferences.
3. Run job discovery using the copied Career-Ops subsystem.
4. View normalized, deduplicated jobs.
5. View Career-Ops match scores and rationales, including low-scoring jobs.
6. Generate tailored resumes using the copied subsystem.
7. Review application packets.
8. Open an ATS/company application page and submit manually.
9. Mark platform submission as confirmed.
10. Prepare an email application draft with the correct resume and manually send it.
11. Prepare a post-application nudge draft and manually send it.
12. Track every application and communication.
13. Receive a follow-up draft after five days if there is no response.
14. View weekly funnel analytics.
15. Historical Career-Ops applications, jobs, statuses, match data, and linked artifacts are migrated and reconciled in the new project, with source data preserved.
16. Run the project independently from the Career-Ops checkout using documented setup steps.

## K. Coverage and unknowns protocol

The handoff is intended to cover the complete agreed product scope, but do not claim “100% complete” merely because all documents have been read. The source repository, installed runtime, external ATS behavior, legal reuse rights, actual data stores and provider APIs contain facts that can only be established by inspection. During Phase 0:
1. Build a requirements traceability matrix mapping every requirement in every specification to source evidence, implementation module, tests and roadmap task.
2. Mark each item `specified`, `verified in source`, `implemented`, `tested`, `accepted`, `blocked` or `not applicable`.
3. Add every discovered requirement or risk to the matrix and roadmap. Do not silently narrow scope.
4. Record unknowns with the exact evidence needed to resolve them, owner, blocker and decision deadline.
5. Identify any spec gaps, contradictions, infeasible requirements, legal constraints or unsafe assumptions and ask the user before proceeding where they affect product behavior or source reuse.
6. Keep `docs/REQUIREMENTS_TRACEABILITY.md`, `docs/DECISIONS.md`, `docs/KNOWN_LIMITATIONS.md`, and `docs/IMPLEMENTATION_STATUS.md` current.
7. A subsystem is complete only when its contract, failure paths, security review, tests, UI states, runbook and acceptance evidence are complete.

Do not ask the user to return to ChatGPT for routine technical decisions. Make reversible engineering decisions consistent with the documented architecture, record rationale in `DECISIONS.md`, and proceed. Ask only for decisions that require user authority: license/reuse approval, destructive or live migration approval, external account/OAuth consent, irreversible data actions, and product tradeoffs not already specified.

## L. Start now

Begin with repository reconnaissance and the license/reuse audit. Do not start coding the new app until you have identified the three exact subsystem boundaries and confirmed that copying is permitted.

### Mandatory user review gate

**Have OpenCode complete the repository reconnaissance and license audit first. Review its findings before allowing it to copy the three Career-Ops subsystems. This avoids building the new project on an incorrect understanding of their dependencies or reuse permissions.**

Do not copy any of the three selected subsystems until the user has reviewed the audit and explicitly approved the copy. This is a hard stop, not a suggestion. You may continue with independent scaffolding only if it does not rely on copied code and does not make the source checkout changes.

At the end of the first pass, report:
- Career-Ops root path and commit.
- Working-tree status.
- License findings.
- Exact discovery/matching/resume source paths.
- Their dependencies and interfaces.
- Baseline test results.
- Proposed sibling project path and stack.
- Any blocker requiring user decision.

Then proceed with implementation if and only if the reuse audit permits it.
