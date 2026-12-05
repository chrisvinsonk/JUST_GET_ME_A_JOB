# Resume Evaluation Test Plan

**Project:** just get me a job  
**Source:** Hiring Agent (interviewstreet/hiring-agent), commit `e0ece80339bb97f16730e430025b7c41b0ba20af`  
**Status:** Planning  

---

## Test Strategy

Tests are organized into four levels:
1. **Unit tests** — individual pipeline stages (PDF extraction, section parsing, normalization, scoring, keyword extraction, parseability)
2. **Integration tests** — adapter + service layer working together
3. **End-to-end tests** — full workflow from resume generation to approval
4. **Security tests** — prompt injection, file validation, secrets handling

All tests use synthetic or anonymized test data. No real personal resumes or API credentials are stored in the repository.

---

## Unit Tests

### PDF Extraction (`tests/test_pdf_extraction.py`)

| Test | Description | Expected Result |
|------|-------------|-----------------|
| `test_extract_text_from_valid_pdf` | Extract text from a valid PDF resume | Non-empty text, correct page count |
| `test_extract_text_from_nonexistent_pdf` | Pass a non-existent file path | Returns None, logs error |
| `test_extract_text_from_corrupted_pdf` | Pass a corrupted PDF file | Returns None, logs error |
| `test_extract_text_from_large_pdf` | Pass a PDF larger than size limit | Returns None or warning |
| `test_pdf_with_tables` | PDF containing tables | Tables extracted as markdown |
| `test_pdf_with_images` | PDF containing images | Images handled without crash |

### Resume Normalization (`tests/test_transform.py`)

| Test | Description | Expected Result |
|------|-------------|-----------------|
| `test_transform_basics_section` | Transform basics data to JSON Resume format | Correct Basics object structure |
| `test_transform_work_experience` | Transform work experience data | Correct Work objects with dates |
| `test_transform_education` | Transform education data | Correct Education objects |
| `test_transform_skills` | Transform skills data | Correct Skill objects with keywords |
| `test_transform_projects` | Transform projects data | Correct Project objects |
| `test_transform_awards` | Transform awards data | Correct Award objects |
| `test_transform_empty_data` | Empty input dict | Returns empty/None gracefully |
| `test_transform_malformed_data` | Malformed input (wrong types) | Returns original data or empty |

### Role Configuration (`tests/test_roles.py`)

| Test | Description | Expected Result |
|------|-------------|-----------------|
| `test_load_software_engineering_intern_role` | Load the shipped role | Returns Role object with 5 categories |
| `test_load_nonexistent_role` | Load a role that doesn't exist | Raises ValueError with available roles |
| `test_role_category_limits` | Check category max scores | open_source=35, self_projects=30, production=25, technical_skills=10, ai_fluency=10 |
| `test_role_bonus_rules` | Check bonus rules | 8 bonus rules with correct point values |
| `test_role_list_available` | List all available roles | Returns ["software_engineering_intern"] |

### Hiring Agent Evaluation (`tests/test_evaluator.py`)

| Test | Description | Expected Result |
|------|-------------|-----------------|
| `test_evaluate_with_mock_llm` | Evaluate resume with mock LLM | Returns EvaluationData with all 5 categories |
| `test_evaluate_all_categories_filled` | Check all categories have scores | All 5 categories present with evidence |
| `test_evaluate_score_within_limits` | Verify score limits | No category exceeds its max |
| `test_evaluate_bonus_capped` | Verify bonus cap | Total bonus <= 20 |
| `test_evaluate_evidence_not_empty` | Verify evidence fields | All evidence fields non-empty strings |
| `test_evaluate_fairness` | Verify no demographic scoring | No scoring based on name, location, institution |

### ATS Compatibility (`tests/test_ats_compatibility.py`)

| Test | Description | Expected Result |
|------|-------------|-----------------|
| `test_keyword_exact_match` | Exact keyword match found | Keyword marked as "exact_match" |
| `test_keyword_synonym_match` | Synonym match found | Keyword marked as "synonym_match" |
| `test_keyword_missing` | Keyword not in resume | Keyword marked as "missing" |
| `test_parseability_check` | Parseable PDF structure | No critical parseability issues |
| `test_parseability_multi_column` | Multi-column layout detected | Warning flagged |
| `test_ats_score_range` | Score within 0-100 | Score is between 0 and 100 |
| `test_mandatory_vs_preferred` | Requirement classification | Mandatory and preferred distinguished |

### Improvement Engine (`tests/test_improvement.py`)

| Test | Description | Expected Result |
|------|-------------|-----------------|
| `test_generate_recommendations` | Generate recommendations from evaluation | Non-empty list of recommendations |
| `test_recommendation_no_invention` | Verify no invented qualifications | All suggestions trace to verified facts |
| `test_recommendation_structure` | Verify recommendation fields | All required fields present |
| `test_misrepresentation_risk_flagged` | High-risk changes flagged | risk_level set appropriately |
| `test_generate_improved_version` | Generate new resume version | New version created, original preserved |

### Versioning (`tests/test_versioning.py`)

| Test | Description | Expected Result |
|------|-------------|-----------------|
| `test_create_resume_version` | Create a new version | Version number incremented |
| `test_compare_versions` | Compare two versions | Score delta calculated |
| `test_restore_version` | Restore a previous version | Original content restored |
| `test_approve_version` | Approve a version | approved flag set |

### Database Models (`tests/test_models.py`)

| Test | Description | Expected Result |
|------|-------------|-----------------|
| `test_create_resume_evaluation` | Create evaluation record | Record saved with all fields |
| `test_create_evaluation_category` | Create category record | Linked to evaluation |
| `test_create_improvement_recommendation` | Create recommendation | Linked to evaluation |
| `test_create_resume_version` | Create version record | Linked to original artifact |
| ` test_foreign_key_constraints` | Verify FK constraints | Orphan records not allowed |

---

## Integration Tests

### Adapter Integration (`tests/test_adapter_integration.py`)

| Test | Description |
|------|-------------|
| `test_resume_artifact_to_json_resume` | Convert our ResumeArtifact to Hiring Agent JSONResume |
| *test_json_resume_to_evaluation_result* | Convert Hiring Agent EvaluationData to our schema |
| `test_job_to_description_text` | Convert Job model to job description text |
| `test_role_selection_from_job` | Select appropriate role from job title/description |
| *test_provider_adapter_chain* | Chain existing LLM gateway through Hiring Agent provider |

### Service Integration (`tests/test_service_integration.py`)

| Test | Description |
|------|-------------|
| `test_evaluate_resume_service` | Full evaluation service call |
| `test_ats_analysis_service` | Full ATS analysis service call |
| `test_generate_improvements_service` | Full improvement generation service call |
| `test_generate_version_service` | Full version generation service call |

---

## End-to-End Tests

### Full Workflow (`tests/test_e2e.py`)

| Test | Description |
|------|-------------|
| `test_e2e_generate_and_evaluate` | Generate resume → evaluate → view report |
| `test_e2e_improve_and_reevaluate` | Evaluate → improve → re-evaluate → compare |
| `test_e2e_approve_final_resume` | Evaluate → improve → approve → enter review queue |
| `test_e2e_reject_invention` | Evaluate → improvement suggests invention → user rejects |
| `test_e2e_detect_ats_problem` | Evaluate → ATS detects formatting problem → fix → re-evaluate |
| `test_e2e_malformed_pdf` | Malformed PDF → graceful error handling |
| `test_e2e_missing_github` | No GitHub profile → evaluation proceeds without GitHub data |
| `test_e2e_provider_failure` | LLM provider fails → error recorded, resume preserved |
| `test_e2e_score_regression` | Improved version scores lower → regression detected |

---

## Security Tests

### Prompt Injection (`tests/test_security.py`)

| Test | Description |
|------|-------------|
| `test_prompt_injection_in_resume` | Resume contains prompt injection text → system instructions not overridden |
| `test_prompt_injection_in_job_desc` | Job description contains prompt injection → not acted upon |
| `test_file_path_traversal` | Malicious file path → rejected |
| `test_file_size_limit` | Oversized file → rejected |
| `test_no_secrets_in_records` | Evaluation records contain no API keys/credentials |

---

## Performance Tests

### Reproducibility (`tests/test_performance.py`)

| Test | Description |
|------|-------------|
| `test_score_reproducibility` | Same resume + job + model → similar scores across runs |
| `test_evaluation_timeout` | Long-running evaluation → timeout handled gracefully |

---

## Test Data

All test data is synthetic and stored in `backend/integrations/hiring_agent/tests/fixtures/`:

| File | Description |
|------|-------------|
| `test_resume_valid.pdf` | Valid synthetic resume PDF |
| `test_resume_malformed.pdf` | Corrupted/malformed PDF |
| `test_resume_large.pdf` | Oversized PDF |
| `test_job_description.txt` | Synthetic job description |
| `test_candidate_profile.json` | Synthetic candidate profile |
| `test_evaluation_result.json` | Mock evaluation result |

---

## Exit Criteria

- [ ] All unit tests pass
- [ ] All integration tests pass
- [ ] All end-to-end tests pass
- [ ] All security tests pass
- [ ] Test coverage >= 80% for new code
- [ ] No security vulnerabilities identified
