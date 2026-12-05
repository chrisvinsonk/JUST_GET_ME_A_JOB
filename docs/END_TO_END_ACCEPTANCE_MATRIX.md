# End-to-end acceptance matrix

A milestone is not complete because code exists. It is complete only when its behavior is demonstrated, tested, documented and reflected in `PROJECT_ROADMAP.md` and `IMPLEMENTATION_STATUS.md`.

| Journey | Preconditions | Expected path | Required proof |
|---|---|---|---|
| First launch | Clean checkout | Setup → DB migration → profile setup → health check → dashboard | Reproducible setup instructions and clean-install test |
| Discover jobs | Configured source | Campaign → discovery → normalize → dedupe → persist provenance | Fixture/contract tests, source trace and idempotency test |
| Match and rank | Candidate profile exists | Matching adapter → assessment → rank → hard flags | Native output preserved; low score remains visible |
| Prepare packet | Selected job | Resume generation → claim validation → packet → review queue | Artifact opens, checksum matches, claims map to evidence |
| Platform application | Packet reviewed | User opens platform → completes form → returns → confirms submitted | Page-open event alone leaves status unsubmitted; explicit confirmation event changes status |
| Direct email application | Listing explicitly provides email channel and recipient | Draft subject/body + correct resume → user reviews → opens provider/local composer → confirms sent | No send API; recipient provenance and attachment checksum recorded |
| Organization nudge | Platform submission confirmed | Contact evidence → nudge draft → user reviews/sends | Cannot draft before submission; contact provenance shown |
| Follow-up | Confirmed application | Due after configured calendar interval → suppression check → draft | Reply/status suppresses; draft only; idempotent scheduler |
| Inbox sync | User connects read-only provider | Sync metadata → match candidate thread → classify → review uncertain match | Minimum scopes; no sending; low-confidence confirmation |
| Weekly learning | Sufficient outcomes | Aggregate → caveated recommendation → user approval | Denominators/sample sizes; no automatic setting mutation |
| Historical migration | Inventory/backup approved | Export → validate → dry run → approval → import → reconcile | Source unchanged; IDs/timestamps/artifacts preserved; reconciliation accepted |
| Recovery | Backup exists | Restore into clean environment → verify | Counts, artifact hashes, login and sample workflows pass |

## Release gates

### Gate A — Repository and legal readiness
- [ ] Source commit and dirty state recorded.
- [ ] License and dependency review complete.
- [ ] Three subsystem boundaries and transitive dependencies identified.
- [ ] User explicitly approves copy.

### Gate B — Independent foundation
- [ ] Sibling project builds and starts independently.
- [ ] No runtime import from source checkout.
- [ ] DB migrations and local auth work.
- [ ] Health checks and basic UI work.

### Gate C — Core job-to-review vertical slice
- [ ] One real permitted discovery source works.
- [ ] Normalization/deduplication and matching work.
- [ ] Resume generation and evidence validation work.
- [ ] One packet can be reviewed end to end.

### Gate D — Assisted external action
- [ ] At least one ATS handoff works without bypassing controls.
- [ ] Direct email draft works with explicit recipient.
- [ ] User-confirmed status and audit timeline work.
- [ ] Nudge and follow-up draft workflows obey prerequisites.

### Gate E — Historical continuity
- [ ] Read-only inventory and backup verified.
- [ ] Dry-run reconciliation reviewed.
- [ ] User explicitly approves import.
- [ ] Import and artifact verification pass.

### Gate F — Release readiness
- [ ] Inbox integration optional and least-privilege if included.
- [ ] Analytics are denominator-correct and caveated.
- [ ] Security/privacy review complete.
- [ ] Restore test and full regression pass.
- [ ] Runbooks and known limitations complete.

## Definition of done for every subsystem

1. Interface/schema documented.
2. Happy path implemented.
3. Empty, invalid, partial, timeout, permission-denied and provider-failure paths handled.
4. Idempotency and retry behavior tested.
5. Audit and observability implemented.
6. UI state for loading/empty/error/partial states implemented where applicable.
7. Unit + integration/contract tests added.
8. Security/privacy implications reviewed.
9. User-facing documentation updated.
10. Roadmap and implementation status updated with evidence and remaining limitations.
