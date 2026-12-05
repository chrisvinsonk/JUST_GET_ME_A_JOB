# Resume Evaluation Implementation Plan

**Project:** just get me a job  
**Source:** Hiring Agent (interviewstreet/hiring-agent), commit `e0ece80339bb97f16730e430025b7c41b0ba20af`  
**Status:** Planning  

---

## Phase 0 — Repository and License Audit (DONE)

- [x] Inspect hiring-agent repository at commit `e0ece80339bb97f16730e430025b7c41b0ba20af`
- [x] Read README, LICENSE (MIT), requirements.txt
- [x] Read all source files: evaluator.py, models.py, llm_utils.py, transform.py, prompt.py, roles.py, pdf.py, pymupdf_rag.py, config.py, github.py
- [x] Read prompt templates: system_message.jinja, basics.jinja, work.jinja, education.jinja, skills.jinja, projects.jinja, awards.jinja, github_project_selection.jinja
- [x] Read role config: roles/software_engineering_intern/{role.json,criteria.jinja,system_message.jinja}
- [x] Read providers.json
- [x] Create `docs/HIRING_AGENT_REUSE_AUDIT.md`
- [x] Create `docs/RESUME_EVALUATION_ARCHITECTURE.md`
- [x] Create `docs/RESUME_EVALUATION_IMPLEMENTATION_PLAN.md` (this file)
- [x] Create `docs/RESUME_EVALUATION_TEST_PLAN.md`
- [x] Create `docs/THIRD_PARTY_LICENSES.md`
- [ ] **Stop and report findings to user before copying source code** (AGPL-3.0 dependency concern)

---

## Phase 1 — Source Integration

- [ ] Create directory structure under `backend/integrations/hiring_agent/`
- [ ] Copy upstream source files (as-is, no modifications):
  - [ ] `evaluator.py`, `models.py`, `llm_utils.py`, `transform.py`, `prompt.py`, `roles.py`
  - [ ] `pdf.py`, `pymupdf_rag.py`, `config.py`, `github.py`
  - [ ] `providers.json`
  - [ ] `prompts/template_manager.py` + all `prompts/templates/*.jinja`
  - [ ] `roles/software_engineering_intern/*.{json,jinja}`
  - [ ] `LICENSE`
- [ ] Verify copied modules import independently (no circular imports)
- [ ] Resolve Python dependency conflicts with existing `backend/requirements.txt`
- [ ] Create `backend/integrations/hiring_agent/README.md` with attribution

---

## Phase 2 — Evaluation Adapter

- [ ] Create `backend/integrations/hiring_agent/adapters/resume_adapter.py`
  - Convert `ResumeArtifact` (file path) → text for Hiring Agent
  - Convert Hiring Agent `JSONResume` → our canonical schemas
- [ ] Create `backend/integrations/hiring_agent/adapters/job_adapter.py`
  - Convert `Job` model → job description text for evaluation
  - Extract role from job title/description for role selection
- [ ] Create `backend/integrations/hiring_agent/adapters/provider_adapter.py`
  - Wrap existing LLM gateway to match `LLMProvider` protocol
  - No duplicate provider configuration
- [ ] Create `backend/integrations/hiring_agent/adapters/evaluation_adapter.py`
  - Convert Hiring Agent `EvaluationData` → our `EvaluationResult` schema
  - Preserve all evidence, scores, bonuses, deductions

---

## Phase 3 — ATS Compatibility Engine

- [ ] Create `backend/integrations/hiring_agent/service/ats_compatibility_service.py`
- [ ] Implement keyword coverage:
  - Extract terms from job description (skills, technologies, certifications, responsibilities)
  - Classify as mandatory / preferred / optional
  - Compare against resume text (exact match, synonym, missing)
- [ ] Implement parseability checks:
  - Detect multi-column layouts, tables, images with text
  - Check section recognition (name, email, phone, headings)
  - Detect broken hyperlinks, inconsistent date formats
- [ ] Implement ATS compatibility score (separate from Hiring Agent score)
- [ ] Label clearly as internal heuristic, not real ATS score

---

## Phase 4 — Improvement Engine

- [ ] Create `backend/integrations/hiring_agent/service/improvement_service.py`
- [ ] Generate evidence-backed recommendations from evaluation findings
- [ ] Validate every proposed change against factuality constraints:
  - No invented employment history, job titles, responsibilities, certifications
  - No invented projects, technology experience, numerical impact
  - Only use information from candidate profile or verified resume content
- [ ] Support two modes: suggestions only vs. assisted improvement
- [ ] Generate new resume version preserving original
- [ ] Each recommendation includes: problem, evidence, suggested change, reason, expected impact, needs_user_input, misrepresentation_risk

---

## Phase 5 — Iterative Evaluation Loop

- [ ] Create `backend/integrations/hiring_agent/service/report_service.py`
- [ ] Run both evaluation engines (Hiring Agent + ATS) on improved version
- [ ] Compare scores and category changes (V1 vs V2)
- [ ] Detect score regressions
- [ ] Implement stopping conditions (configurable max iterations, default 3)
- [ ] Support user stop at any point
- [ ] Preserve all generated versions
- [ ] Allow version comparison and restoration

---

## Phase 6 — API and Database

- [ ] Create database migration for new models:
  - `resume_evaluations`, `resume_evaluation_categories`, `resume_evidence`
  - `resume_improvement_recommendations`, `resume_versions`, `resume_version_comparisons`
  - `evaluation_rubrics`
- [ ] Create API routes:
  - [ ] `POST /api/evaluations/` — trigger evaluation
  - [ ] `GET /api/evaluations/{evaluation_id}` — get evaluation result
  - [ ] `GET /api/evaluations/` — list evaluations for a job/resume
  - [ ] `POST /api/evaluations/{evaluation_id}/improvements` — generate improvements
  - [ ] `POST /api/evaluations/{evaluation_id}/generate-version` — create improved version
  - [ ] `POST /api/resumes/{resume_id}/reevaluate` — re-evaluate
  - [ ] `GET /api/resumes/{resume_id}/versions` — list versions
  - [ ] `GET /api/resumes/{resume_id}/compare/{other_version_id}` — compare versions
  - [ ] `POST /api/resumes/{resume_id}/approve` — approve final resume
- [ ] Register router in `backend/app/main.py`
- [ ] Add background task support (Celery) for lengthy evaluations

---

## Phase 7 — UI Integration

- [ ] Add evaluation panel to Resume Studio page
- [ ] Add category breakdown view
- [ ] Add resume comparison view
- [ ] Add approval flow (approve/reject improvements)
- [ ] Integrate with application review queue (approved resumes enter queue)
- [ ] No automatic submission — user must confirm

---

## Phase 8 — Testing and Hardening

- [ ] Unit tests for each pipeline stage
- [ ] Integration tests for adapter + service layer
- [ ] End-to-end tests for full workflow
- [ ] Test provider failures, malformed PDFs, missing GitHub profiles
- [ ] Test factuality constraints (no invented experience)
- [ ] Test score reproducibility (same resume + job = consistent scores)
- [ ] Run full test suite: `pytest`

---

## Phase 9 — Documentation and Roadmap

- [ ] Update `docs/IMPLEMENTATION_STATUS.md` with new phase
- [ ] Update `docs/PROJECT_ROADMAP.md` with resume evaluation phase
- [ ] Update `docs/REQUIREMENTS_TRACEABILITY.md` with new requirements
- [ ] Update `docs/DECISIONS.md` with architecture decisions
- [ ] Update `docs/KNOWN_LIMITATIONS.md` with AGPL-3.0 concern, LLM non-determinism
- [ ] Update `backend/requirements.txt` with new dependencies
- [ ] Update `.env.example` with new env vars
- [ ] Update `docker-compose.yml` if needed

---

## Exit Criteria

- [ ] All upstream source copied with MIT attribution preserved
- [ ] Evaluation runs on generated resumes
- [ ] Role-appropriate rubrics used (not just software_engineering_intern)
- [ ] Every category score has supporting evidence
- [ ] ATS compatibility evaluated separately
- [ ] Recommendations cannot invent qualifications
- [ ] New versions can be generated and re-evaluated
- [ ] Original and improved versions comparable
- [ ] Score regressions detected
- [ ] User can approve/reject changes
- [ ] Previous versions restorable
- [ ] Final approved resume enters review queue
- [ ] No automatic application submission
- [ ] All tests pass
