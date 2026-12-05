# Package contents and execution order

This is the complete handoff specification package, not generated application source code.

## Documents

| File | Purpose |
|---|---|
| `README.md` | Product decisions, guardrails and reading order |
| `docs/PRODUCT_REQUIREMENTS.md` | User requirements and product scope |
| `docs/ARCHITECTURE.md` | System architecture, boundaries, stack and API surface |
| `docs/MODULE_IMPLEMENTATION_PLAN.md` | Phased, step-by-step subsystem build plan |
| `docs/SUBSYSTEM_SPECIFICATIONS.md` | Detailed subsystem responsibilities, inputs, outputs, behavior, edge cases and tests |
| `docs/DATA_MODEL_AND_WORKFLOWS.md` | Canonical entities, states and end-to-end workflows |
| `docs/API_AND_EVENT_CONTRACTS.md` | HTTP APIs, event contracts, persistence and invariants |
| `docs/UX_AND_PRODUCT_BEHAVIOR.md` | Screen-by-screen UI and interaction requirements |
| `docs/SECURITY_PRIVACY_OPERATIONS.md` | Threat model, privacy, LLM safety, deployment, backup, observability and runbooks |
| `docs/CAREER_OPS_DATA_MIGRATION.md` | Safe historical data inventory/export/import/reconciliation plan |
| `docs/END_TO_END_ACCEPTANCE_MATRIX.md` | Full user journeys, release gates and definition of done |
| `docs/PROJECT_ROADMAP.md` | Required/proposed/blocked progress tracking |
| `docs/TEST_PLAN_AND_ACCEPTANCE.md` | Test strategy and acceptance criteria |
| `docs/IMPLEMENTATION_STATUS_TEMPLATE.md` | Status reporting template |
| `opencode/MASTER_BUILD_PROMPT.md` | Master instructions to execute the project in OpenCode Desktop |

## Required execution sequence

1. Open the Career-Ops repository and run the master prompt.
2. Allow repository reconnaissance, license/dependency audit and read-only data inventory only.
3. Review the generated reuse audit, data inventory, requirements traceability matrix and migration plan.
4. Explicitly approve or reject copying the three selected subsystems.
5. Let OpenCode create the independent sibling project and implement the foundation/core vertical slice.
6. Review migration backup, mappings and dry-run reconciliation; explicitly approve live import.
7. Continue through ATS/email/follow-up/analytics and release gates.

## Important boundary

No document can know the exact internal code, license, database schema, artifact paths, active configuration, ATS coverage or provider permissions of a local Career-Ops installation that has not been inspected. The master prompt requires OpenCode to discover and document those facts. This is intentional; inventing them would create a dangerous false sense of completeness.
