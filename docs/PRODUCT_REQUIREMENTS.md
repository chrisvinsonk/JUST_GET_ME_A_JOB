# Product Requirements — just get me a job

## 1. Product statement

Build a local-first job-search workbench that discovers relevant vacancies, ranks them against a verified candidate profile, creates job-specific resumes and recruiter communications, and helps the user process a configurable daily application target. It should support both platform/ATS applications and direct email applications, plus optional post-application nudges to organization contacts.

The product optimizes for **refined quantity**: maximize the number of genuinely relevant applications the user can review and submit, without treating an AI score as an absolute gate. A low match score may lower priority, but must not automatically hide or block a job. Hard eligibility mismatches (for example, required location/work authorization/mandatory license) should be clearly flagged, not silently conflated with a low soft-match score.

## 2. User and operating model

Primary user: an individual candidate managing their own job search from a laptop.

Operating mode: **assisted execution**.

- The system may run scheduled discovery, scoring, resume generation, draft creation, deduplication, reminders, and response classification.
- The user reviews each application packet and performs the final submit/send action.
- No unattended bulk submission or unattended outbound email sending.
- The application target is editable at runtime in Settings and in the daily campaign setup. Initial suggested default: 50, but never hard-code it as a fixed limit.
- A target is a goal for work prepared/reviewed, not a guarantee of available jobs or completed submissions.

## 3. Core user journey

1. User opens the dashboard and starts or configures today's campaign.
2. User sets target count, date window, locations, role families, seniority, work mode, compensation preferences, sources, and application channels.
3. Discovery subsystem retrieves jobs from configured sources.
4. Normalization and deduplication produce canonical job records.
5. Matching subsystem scores and explains fit against the candidate's master profile.
6. User sees all eligible discoveries, ranked by score and priority. Low scores remain accessible with transparent reasons.
7. Resume generation subsystem creates a tailored resume for each selected job, constrained to verified facts.
8. Application preparation creates:
   - ATS/company portal packet with required fields and answers where supported.
   - Direct application email draft, where the vacancy accepts email applications.
   - Optional post-application nudge draft to a relevant organization contact after the user records a successful platform submission.
9. User reviews job, resume, answers, recipient, subject, and message.
10. User explicitly clicks the relevant `Open application`, `Mark submitted`, `Open email draft`, or `Send email` action. Where direct in-app sending is later supported, it must still require a separate explicit confirmation for that individual message.
11. Tracker records the outcome, timestamp, channel, resume version, and evidence.
12. Follow-up monitor identifies applications with no response after a configurable interval (default five calendar days) and prepares a draft; user approves sending.
13. Weekly analytics summarize funnel outcomes and suggest adjustments to targeting and matching weights. User approves profile/policy changes.

## 4. Functional requirements

### FR-01 Candidate profile
- Store a master candidate profile with contact details, location preferences, work authorization, education, employment, skills, projects, achievements, certifications, links, and preferences.
- Mark each profile fact as user-verified or unverified.
- Keep source/provenance for important claims.
- Support editing and importing existing resume material.
- Never infer missing facts as true.

### FR-02 Job discovery — integrate existing subsystem
- Integrate the existing subsystem after license review.
- Preserve its existing discovery behavior, supported sources, configuration, and internal dependencies.
- Do not rewrite it merely to fit a preferred architecture.
- Add a thin adapter to map its output to the new canonical `Job` schema.
- Any required compatibility changes must be isolated in wrappers/adapters; document unavoidable source changes separately and obtain user approval before changing subsystem internals.

### FR-03 Intelligent matching — integrate existing subsystem
- Integrate as-is after license review.
- Preserve scoring and explanation logic.
- Integrate its output through an adapter.
- Do not add a hard minimum score gate to the application queue.
- Display score, score dimensions, rationale, missing skills, strengths, uncertainty, and hard eligibility flags.
- Permit user-configurable sorting and filters, including low-score opportunities.
- Distinguish a soft match score from a hard eligibility constraint.

### FR-04 Resume generation — integrate existing subsystem
- Integrate as-is after license review.
- Preserve its templates, tailoring logic, and output behavior.
- Integrate through an adapter.
- Add a validation layer outside the integrated subsystem to compare generated claims with verified candidate facts.
- Save each generated artifact with job ID, template/version, generation timestamp, and checksum.
- Provide preview, download/export, and user editing before application.

### FR-05 Job normalization and deduplication — new
- Normalize source records into a canonical schema.
- Deduplicate by canonical URL, ATS requisition ID, company + title + location, and fuzzy description similarity.
- Preserve source records and provenance.
- Track first seen, last seen, and source list.

### FR-06 Daily campaign and target management — new
- User can set daily target at any time.
- Target is configurable; no fixed maximum imposed by product logic. Operational safety limits may be configured by the user/admin and clearly disclosed.
- Show target, prepared, reviewed, submitted (user-confirmed), remaining, and blocked/needs-attention counts.
- Let user pause/resume a campaign.
- Do not silently count generated drafts as submitted applications.

### FR-07 Application preparation and ATS workflow — new
- Create an application packet per job: tailored resume, cover letter if needed, form-answer suggestions, job link, required-field checklist, and instructions.
- Support adapter interfaces for ATS/company platforms.
- Prefer official APIs or documented, permitted integrations.
- For browser-assisted forms, use visible user-controlled browser interaction where permitted. Pause on CAPTCHA, MFA, login challenges, terms prompts, or any access restriction.
- Never auto-submit. User performs final submit on the platform.
- After user submits, user confirms submission or the app records reliable evidence only if explicitly available; do not infer submission from a form being opened.
- Maintain adapter-specific test fixtures using synthetic data.

### FR-08 Direct email applications — new
- Detect or let the user specify when a job accepts applications by email.
- Generate an individualized email with recipient, subject, body, and tailored resume attachment.
- Validate recipient and attachment before showing the draft.
- Support opening a draft in the user's configured mail client/provider. If Gmail integration is implemented, create a draft by default.
- Sending requires explicit user review and confirmation for that specific email.
- Track draft-created, user-sent, bounced, and replied statuses separately.
- Never guess a recruiter email address. Contact discovery must use public, legitimate sources and show source/provenance.

### FR-09 Post-application organization nudge — new
- After the user confirms an ATS/platform application, offer to prepare a separate, concise message to a relevant recruiter/hiring manager/team contact.
- Message must truthfully state that the user applied, identify the role, and include a concise reason for interest.
- Do not send repeated or mass messages to multiple employees. Default: one relevant contact per application; user may edit.
- Require user confirmation before sending.
- Track recipient, source, message, send status, and replies.

### FR-10 Follow-up management — new
- Default follow-up interval: five calendar days after confirmed submission, configurable.
- Suppress follow-up if a response, rejection, interview request, or other meaningful status change is recorded.
- Prepare a draft, never send automatically.
- Support snooze, dismiss, edit, and mark sent.
- Do not follow up more than once without explicit user direction.

### FR-11 Inbox/response tracking — new
- Optional email integration to detect replies to tracked applications.
- Use provider APIs/connectors with explicit user authorization.
- Match messages using thread IDs, known addresses, job/company references, and user confirmation when uncertain.
- Classify as recruiter response, rejection, interview/assessment, request for information, automated acknowledgement, or unrelated.
- Show the source email/thread and confidence; do not silently change status on uncertain classifications.

### FR-12 Application tracker — new
- Searchable table and Kanban view.
- Statuses: discovered, shortlisted, preparing, ready_for_review, applied_platform, applied_email, nudge_draft, nudged, follow_up_due, replied, interview, assessment, rejected, withdrawn, archived, error.
- Preserve event history; do not overwrite historical state.
- Allow manual correction.

### FR-13 Weekly learning and analytics — new
- Weekly summary of discovered → shortlisted → prepared → submitted → response → interview → offer.
- Analyze response rates by source, role family, seniority, location, score band, resume version, and channel.
- Avoid causal claims from small samples.
- Suggest, but do not automatically apply, changes to matching weights or search preferences.
- User can accept/reject each recommendation.

### FR-14 Notifications and reminders — new
- In-app reminders for review queue, follow-ups due, errors, and weekly summary.
- Optional desktop/email notifications, user-configurable.
- Avoid notification spam.

### FR-15 Audit, privacy, and security — new
- Encrypt secrets at rest where feasible; use OS keychain or environment-based secret management.
- Never commit API keys, cookies, OAuth tokens, personal resumes, or generated application files.
- Provide data export and deletion.
- Log user actions and external side effects.
- Minimize stored personal data and restrict logs from containing full sensitive content unnecessarily.

## 5. Non-functional requirements

- Local-first development and single-user deployment initially.
- Clear separation between integrated subsystems and new modules.
- Adapter interfaces isolate upstream code from the new application.
- Background tasks are resumable and idempotent.
- All external actions have visible status and audit events.
- Graceful handling of rate limits, unavailable sites, expired sessions, and model errors.
- Unit, integration, and end-to-end tests.
- Docker Compose development environment.
- Documentation for setup, backup, restore, configuration, and troubleshooting.
- No requirement for paid model/API services; provide configurable local and hosted model providers, and disclose capability trade-offs.

## 6. Explicitly out of scope for initial release

- Automatic final application submission.
- Automatic email sending without per-message approval.
- CAPTCHA/MFA bypass or stealth automation.
- Fabricating or exaggerating candidate credentials.
- Mass unsolicited outreach to unrelated employees.
- Guaranteed job volume or guaranteed interview outcomes.
- Multi-user SaaS tenancy.
