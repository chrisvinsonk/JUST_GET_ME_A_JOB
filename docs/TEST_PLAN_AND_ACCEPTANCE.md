# Test plan and acceptance criteria

## Acceptance criteria

### Integration
- [ ] Source checkout is not modified.
- [ ] License and dependency review is documented.
- [ ] Discovery, matching, and resume generation are integrated with provenance and required license notices.
- [ ] Integrated subsystem logic is not refactored or silently changed.
- [ ] New project runs independently.
- [ ] Adapter contract tests pass.

### Discovery and matching
- [ ] Jobs from configured sources normalize to canonical records.
- [ ] Duplicate jobs collapse to one canonical record with multiple source references.
- [ ] Match score and explanation are persisted.
- [ ] Low-score jobs remain visible and can be selected.
- [ ] Hard eligibility flags are displayed separately from score.

### Resume generation
- [ ] Each prepared application has a job-specific resume artifact.
- [ ] Generated claims trace to verified profile facts.
- [ ] Unknown facts are not invented.
- [ ] Resume version and checksum are stored.
- [ ] User can preview/edit/download.

### Assisted application
- [ ] No unattended platform submission exists.
- [ ] Opening a job/application page does not mark it submitted.
- [ ] User must explicitly confirm submission.
- [ ] Every application has an audit timeline.
- [ ] Duplicate application prevention works.

### Email
- [ ] Email application drafts require an explicit listed/user-provided recipient.
- [ ] Correct tailored resume is attached.
- [ ] User must review and send.
- [ ] Post-application nudge is only offered after confirmed application.
- [ ] Nudge is individualized and has contact provenance.
- [ ] No invented email addresses.

### Follow-up and responses
- [ ] Default follow-up is five calendar days and configurable.
- [ ] A reply suppresses a pending follow-up.
- [ ] Follow-up is a draft, not automatically sent.
- [ ] Uncertain email-to-application matches require confirmation.

### Campaign and dashboard
- [ ] User can change daily target in UI.
- [ ] Dashboard distinguishes target, prepared, awaiting review, and user-confirmed submitted.
- [ ] Pause/resume works.
- [ ] Weekly report includes sample sizes and avoids unsupported causal claims.

### Operations and security
- [ ] Background tasks are idempotent and retry safely.
- [ ] Secrets are excluded from Git.
- [ ] Services bind to localhost by default.
- [ ] Backup and restore are documented and tested.
- [ ] Unit, integration, and UI smoke tests pass.

## Required test scenarios

1. Same job discovered from two sources.
2. Same job discovered on consecutive days.
3. Job with a low score but no hard eligibility conflict.
4. Job with missing salary or location data.
5. Resume generator attempts to invent a skill (must be rejected/flagged).
6. User edits generated resume then regenerates it (prior version preserved).
7. ATS page opened but user does not submit (must remain unsubmitted).
8. User confirms platform submission (follow-up scheduled).
9. Email job without recipient (must request recipient; do not guess).
10. Email draft with wrong resume (must fail validation).
11. Reply arrives before follow-up deadline (follow-up suppressed).
12. Worker crashes mid-campaign (resume without duplicate work).
13. Model provider unavailable (job remains retryable).
14. Source rate limit encountered (backoff; no bypass).
15. Daily target changed mid-campaign (new target reflected without corrupting progress).
