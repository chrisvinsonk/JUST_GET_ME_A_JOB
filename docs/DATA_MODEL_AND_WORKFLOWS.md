# Data model and workflow specification

## 1. Core entities

### CandidateProfile
- `id`
- `full_name`
- `email`
- `phone`
- `current_location`
- `location_preferences[]`
- `work_authorization`
- `education[]`
- `employment[]`
- `skills[]`
- `projects[]`
- `certifications[]`
- `links{}`
- `preferences{}`
- `verified_facts[]`
- `created_at`, `updated_at`

Each factual claim used in generated content must trace to a verified fact or be omitted/flagged for user confirmation.

### Job
- `id`
- `canonical_url`
- `source_ids[]`
- `external_job_id`
- `company_name`
- `title`
- `description`
- `location`
- `work_mode`
- `employment_type`
- `seniority`
- `salary_range`
- `required_skills[]`
- `preferred_skills[]`
- `application_method` (`ats`, `email`, `external`, `unknown`)
- `application_email`
- `posted_at`
- `first_seen_at`
- `last_seen_at`
- `dedupe_key`
- `raw_source_payload` (redacted/minimized)

### MatchAssessment
- `id`
- `job_id`
- `candidate_profile_version`
- `overall_score`
- `dimension_scores{}`
- `strengths[]`
- `gaps[]`
- `hard_eligibility_flags[]`
- `rationale`
- `model_provider`
- `model_name`
- `created_at`

### Campaign
- `id`
- `name`
- `target_count`
- `date_window`
- `filters{}`
- `sources[]`
- `channels[]`
- `status`
- `started_at`
- `ended_at`
- `created_at`

### Application
- `id`
- `job_id`
- `campaign_id`
- `status`
- `channel`
- `match_assessment_id`
- `resume_artifact_id`
- `cover_letter_artifact_id`
- `submitted_at`
- `submission_confirmed_by_user`
- `external_confirmation_reference`
- `next_follow_up_at`
- `created_at`
- `updated_at`

Unique rule: prevent a second active application for the same candidate + canonical job/requisition unless the user explicitly overrides with a reason.

### Artifact
- `id`
- `application_id`
- `kind` (`resume`, `cover_letter`, `email_body`, `nudge`, `answers`)
- `storage_path`
- `mime_type`
- `checksum`
- `version`
- `generated_at`
- `user_edited_at`
- `verified_claims[]`

### Contact
- `id`
- `company_name`
- `name`
- `role`
- `email`
- `source_url`
- `source_checked_at`
- `user_supplied`
- `verified_by_user`

### Message
- `id`
- `application_id`
- `contact_id`
- `kind` (`email_application`, `post_application_nudge`, `follow_up`, `reply`)
- `provider`
- `provider_draft_id`
- `provider_thread_id`
- `subject`
- `body`
- `status` (`draft`, `ready_for_review`, `sent_by_user`, `received`, `bounced`, `dismissed`)
- `created_at`
- `sent_at`

### ApplicationEvent
- `id`
- `application_id`
- `event_type`
- `actor` (`system`, `user`, `integration`)
- `details{}`
- `created_at`

### ReviewQueueItem
- `id`
- `application_id`
- `item_type`
- `status`
- `priority`
- `due_at`
- `created_at`
- `resolved_at`

## 2. State machine

Suggested statuses:
- `discovered`
- `shortlisted`
- `preparing`
- `ready_for_review`
- `opened_on_platform`
- `applied_platform`
- `email_draft_ready`
- `applied_email`
- `nudge_draft_ready`
- `nudged`
- `follow_up_due`
- `replied`
- `interview`
- `assessment`
- `rejected`
- `withdrawn`
- `archived`
- `error`

State changes must be event-backed. For example, opening an application page is not proof of submission. Only a user confirmation or reliable permitted provider evidence can set `applied_platform` / `applied_email`.

## 3. Daily campaign workflow

1. User configures target and filters.
2. System starts discovery tasks.
3. Sources return raw job records.
4. Normalizer creates canonical jobs.
5. Deduplicator merges duplicates and records source provenance.
6. Integrated matcher assesses all jobs.
7. Rank results; do not drop low-scoring jobs solely because of score.
8. Flag hard eligibility mismatches separately.
9. Select a batch for preparation, prioritizing high-fit jobs while keeping lower-fit results discoverable.
10. Resume generator creates job-specific resume.
11. Claim validator checks generated resume against verified facts.
12. Packet builder creates ATS or email review packet.
13. User reviews each packet and makes final external action.
14. User confirms actual submission.
15. Tracker updates application state and schedules follow-up.

## 4. Email application workflow

1. Job record indicates an email application channel and explicit recipient.
2. User selects `Prepare email application`.
3. System generates subject/body using job and verified candidate profile.
4. System attaches the resume artifact linked to this job.
5. User reviews recipient, subject, body, attachment.
6. User opens provider draft or local mail composer.
7. User sends from their email client.
8. User marks sent or authorized integration records sent status.
9. System records event and follow-up due date.

## 5. Post-application nudge workflow

1. Application reaches `applied_platform` only after user confirmation.
2. System offers `Prepare organization nudge`.
3. Contact must be public, user-supplied, or otherwise legitimately obtained with source recorded.
4. Draft mentions exact role and truthful application status.
5. User reviews and sends.
6. Tracker records nudge independently.
7. Do not create repeated nudges automatically.

## 6. Follow-up workflow

1. Scheduler finds confirmed applications whose `next_follow_up_at` has passed.
2. Exclude applications with replies, rejections, interviews, assessments, withdrawal, or existing follow-up.
3. Generate follow-up draft.
4. Add review queue item.
5. User reviews and sends.
6. Record event and prevent another automatic follow-up unless user requests it.

## 7. Daily metrics

Display separately:
- Jobs discovered
- Unique jobs after deduplication
- Jobs scored
- Applications prepared
- Packets awaiting review
- Platform applications confirmed by user
- Email applications confirmed by user
- Organization nudges sent
- Follow-ups due
- Replies received

Never combine prepared drafts and submitted applications into one total.
