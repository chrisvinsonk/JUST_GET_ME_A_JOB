# UX and product behavior specification

## 1. Product interaction model

The application is an assisted-execution workbench, not an autonomous submission bot. The interface should make the next useful user action obvious while keeping provenance, uncertainty and approval state visible. No external submit/send action may be hidden in a bulk action, background task, scheduled job or keyboard shortcut without a clear per-item confirmation.

## 2. Primary navigation and screens

### Command Center
- Today's configurable target and progress, with separate counters for discovered, unique, scored, prepared, awaiting review, and user-confirmed applications.
- Active campaigns, source health, worker/queue status, pending review, follow-ups due, recent replies and recent errors.
- Quick actions: create campaign, resume paused campaign, review next packet.
- Avoid celebratory vanity metrics; use factual operational status.

### Campaign Builder
- Target count editable at any time; clearly explain that it is a planning target, not a guarantee or submission cap.
- Role/title, location, work mode, seniority, date range, sources and channels.
- Advanced options collapsed by default: concurrency, per-source rate limits, exclusions, salary preference, schedule.
- Preview config before start; show snapshot/version and what changes affect an active run.

### Job Explorer
- Search/filter/sort by company, title, location, source, posted date, match score, eligibility flags and application method.
- Display score plus dimension rationale and hard eligibility flags separately.
- Low scores remain visible; user can shortlist/prepare despite score unless a genuine hard restriction is present. Hard restriction can be overridden only with an explicit user reason where legally/ethically appropriate.
- Show source links, first/last seen and duplicate/provenance details.

### Review Queue
- One application packet per review context, with job summary, profile facts used, score/rationale, missing information, resume/cover letter preview, suggested answers and application instructions.
- Clearly label `AI-generated`, `user-edited`, `verified fact`, `unknown/needs input`.
- User can edit, regenerate, open platform, create email draft, skip or save for later.
- Final submit/send remains on external platform/provider and is manually performed by user.

### Resume Studio
- Artifact version history, source profile version, target job, template/model metadata and claim validation.
- Diff generated vs edited versions. Never overwrite previous artifacts.
- Unsupported factual claims are highlighted with evidence references; allow correction or removal.

### Application Tracker
- Table and Kanban views, with filters by status, channel, company, date, campaign and follow-up state.
- Timeline records discovery, preparation, user edits, page opening, user-confirmed submission, messages, replies, interviews, assessments and outcomes.
- Imported legacy records are visibly marked as migrated, with original IDs and timestamps accessible.

### Outreach Studio
- Separate tabs/types for direct application emails, post-application nudges and follow-ups.
- Contact provenance, recipient, subject, body, attachment, draft/sent state, and explicit user send confirmation.
- Prevent duplicate outreach and show previous communications before creating a new draft.

### Follow-up Center
- Due/upcoming/snoozed/dismissed tabs.
- Show why a follow-up is due and why any candidate was suppressed.
- Draft-only behavior with edit, snooze, dismiss and mark-sent actions.

### Weekly Analytics
- Funnel by source/channel/role/location/score band/resume variant.
- Denominators, sample sizes, missing outcomes and date range shown.
- Recommendations have evidence, caveats and a preview of proposed config changes. User approves each change.

### Profile and Settings
- Profile fact ledger with verification status and evidence.
- Editable daily target, timezone, follow-up interval, sources, model provider, storage path, privacy/retention, integrations and export/delete controls.
- Integration scopes and permissions shown before connection.

## 3. Interaction and accessibility

- Responsive desktop-first layout; keyboard navigation, visible focus, semantic labels, sufficient contrast and accessible dialogs.
- Destructive or irreversible actions require confirmation and clear consequences.
- Long-running operations show queued/running/paused/failed/completed states and allow safe navigation away.
- Empty, loading, partial failure and offline states must be designed—not just happy paths.
- Never use color alone for status. Provide text labels and icons with accessible names.
- Errors should say what happened, whether retry is safe, and what the user can do next.

## 4. Content and trust language

Avoid presenting model output as fact. Use labels such as `Suggested`, `Needs your confirmation`, `Source says`, `Verified in profile`, and `User confirmed`. Explain match scores as ranking signals, not probability of hiring. Never claim an application was submitted unless the tracker has a qualifying confirmation event.
