# Hiring Agent Reuse Audit

**Project:** just get me a job  
**Source repository:** https://github.com/interviewstreet/hiring-agent  
**Source commit:** `e0ece80339bb97f16730e430025b7c41b0ba20af` (branch: `main`)  
**Source license:** MIT (Copyright 2025 HackerRank)  
**Audit date:** 2026-12-02  
**Auditor:** OpenCode  
**Reuse approved:** Pending user review  

---

## License Finding

Hiring Agent is distributed under the **MIT License** (Copyright 2025 HackerRank). The MIT license permits copying, modification, merging, publishing, distribution, sublicensing, and sale, provided the original copyright and permission notice are included in all copies or substantial portions of the Software. Copying the evaluation pipeline into just-get-me-a-job is therefore permitted.

**Attribution obligations:**
- Preserve the MIT copyright notice and permission notice in all copied files.
- Preserve original copyright/license headers in source files.
- Document reuse in `THIRD_PARTY_LICENSES.md` and `docs/HIRING_AGENT_REUSE_AUDIT.md`.
- Document the repository URL and commit SHA.

**Third-party dependencies** (from hiring-agent `requirements.txt`) must be reviewed independently:
| Package | Version | License |
|---------|---------|---------|
| pymupdf | >=1.23.0 | AGPL-3.0 (see note below) |
| pydantic | ==2.11.7 | MIT |
| requests | ==2.33.0 | Apache-2.0 |
| pymupdf4llm | ==0.2.7 | AGPL-3.0 (see note below) |
| Jinja2 | ==3.1.6 | BSD-3-Clause |
| google-generativeai | ==0.4.0 | Apache-2.0 |
| python-dotenv | ==1.2.2 | MIT |

> **Note:** `pymupdf` and `pymupdf4llm` are distributed under the GNU Affero General Public License (AGPL-3.0), which is a **strong copyleft** license. This differs from the MIT license of the hiring-agent source code itself. If AGPL-3.0 code is distributed as part of a larger work, the entire combined work may need to be released under AGPL-3.0. This is a material compliance concern that must be resolved before copying. Options include: (a) use a different PDF extraction library (e.g., `pdfplumber`, `PyPDF2`, or `pdfminer.six` under MIT/BSD), or (b) obtain confirmation that AGPL-3.0 is acceptable for this project's distribution model.

## Subsystem: Resume Evaluation Pipeline (Hiring Agent)

| Item | Detail |
|------|--------|
| **Source paths** | `evaluator.py`, `models.py`, `llm_utils.py`, `transform.py`, `prompt.py`, `roles.py`, `score.py`, `pdf.py`, `pymupdf_rag.py`, `config.py`, `github.py` |
| **Provider configs** | `providers.json` |
| **Prompt assets** | `prompts/template_manager.py`, `prompts/templates/*.jinja` (8 templates) |
| **Role config** | `roles/software_engineering_intern/{role.json,criteria.jinja,system_message.jinja}` |
| **Entry point** | `python score.py <pdf> --role <role_name>` (CLI, not a library) |
| **Configuration** | `.env.example`, `DEFAULT_MODEL`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `GITHUB_TOKEN` |
| **External dependencies** | `pymupdf`, `pymupdf4llm`, `pydantic`, `requests`, `Jinja2`, `google-generativeai`, `python-dotenv` |
| **Transitive internal deps** | See shared modules above |
| **Test coverage** | None found in repository (no tests directory) |
| **Behavior preserved as-is** | Yes — zero refactoring of copied source; integration via adapters only |

## Compatibility Changes

No changes are made inside copied subsystems. Behavior, prompts, scoring, templates, and internal function names are preserved as-is. Thin adapter/wrapper code is added in `backend/integrations/hiring_agent/adapters/` to translate between Hiring Agent internal schemas and the new canonical schemas. No compatibility changes inside copied subsystems are required.

## Files Selected for Reuse

### Core evaluation modules (copied unchanged)

| Source path | Destination path | Adapted? | Reason |
|-------------|-----------------|----------|--------|
| `evaluator.py` | `backend/integrations/hiring_agent/upstream/evaluator.py` | No | Core evaluation logic, preserved as-is |
| `models.py` | `backend/integrations/hiring_agent/upstream/models.py` | No | Pydantic schemas, provider protocol, bonus/deduction models |
| `llm_utils.py` | `backend/integrations/hiring_agent/upstream/llm_utils.py` | No | LLM provider initialization, JSON extraction |
| `transform.py` | `backend/integrations/hiring_agent/upstream/transform.py` | No | Resume normalization to JSON Resume format |
| `prompt.py` | `backend/integrations/hiring_agent/upstream/prompt.py` | No | DEFAULT_MODEL, MODEL_PARAMETERS re-export |
| `roles.py` | `backend/integrations/hiring_agent/upstream/roles.py` | No | Role definition loading and scaffolding |
| `pdf.py` | `backend/integrations/hiring_agent/upstream/pdf.py` | No | PDF text extraction and section parsing |
| `pymupdf_rag.py` | `backend/integrations/hiring_agent/upstream/pymupdf_rag.py` | No | PDF-to-Markdown conversion (PyMuPDF4LLM) |
| `config.py` | `backend/integrations/hiring_agent/upstream/config.py` | No | Provider/model resolution from providers.json |
| `github.py` | `backend/integrations/hiring_agent/upstream/github.py` | No | GitHub profile and repository enrichment |

### Configuration and assets (copied unchanged)

| Source path | Destination path | Adapted? | Reason |
|-------------|-----------------|----------|--------|
| `providers.json` | `backend/integrations/hiring_agent/upstream/providers.json` | No | Provider configurations |
| `prompts/template_manager.py` | `backend/integrations/hiring_agent/upstream/prompts/template_manager.py` | No | Jinja template management |
| `prompts/templates/*.jinja` (8 files) | `backend/integrations/hiring_agent/upstream/prompts/templates/*.jinja` | No | Section extraction and scoring prompts |
| `roles/software_engineering_intern/*.{json,jinja}` (3 files) | `backend/integrations/hiring_agent/upstream/roles/software_engineering_intern/*.{json,jinja}` | No | Role rubric configuration |

### License

| Source path | Destination path | Adapted? | Reason |
|-------------|-----------------|----------|--------|
| `LICENSE` | `backend/integrations/hiring_agent/upstream/LICENSE` | No | MIT license, preserved as-is |

### Files NOT copied (with justification)

| Source path | Reason excluded |
|-------------|----------------|
| `score.py` | CLI entry point, not a library; replaced by our FastAPI service layer |
| `requirements.txt` | Dependencies integrated into our existing `backend/requirements.txt` |
| `.env.example` | Environment variables added to our existing `.env.example` |
| `.python-version` | Not needed; our project manages its own Python version |
| `CONTRIBUTING.md` | Project-specific contribution guidelines, not needed |
| `cache/` directory | Runtime cache, not source code |
| `resume/` directory | Sample data, not source code |

## Adapter Architecture

New application-specific code (NOT copied from upstream) is added in:

- `backend/integrations/hiring_agent/adapters/` — Schema translation between Hiring Agent and just-get-me-a-job
- `backend/integrations/hiring_agent/service/` — Business logic service layer
- `backend/integrations/hiring_agent/schemas/` — Pydantic API schemas for evaluation
- `backend/integrations/hiring_agent/tests/` — Unit and integration tests

No upstream source file is modified. All application-specific changes live in adapters and service layer.

## Blockers Requiring User Decision

1. **AGPL-3.0 dependency concern**: `pymupdf` and `pymupdf4llm` are AGPL-3.0 licensed, which is strong copyleft. This may affect the project's distribution model. User must confirm AGPL-3.0 is acceptable, or we must substitute a different PDF extraction library (e.g., `pdfplumber` under MIT).

2. **LLM provider selection**: Hiring Agent supports Ollama (local) and Gemini (hosted). The existing project already has its own LLM infrastructure. User must confirm whether to reuse existing provider abstractions or add Hiring Agent's `OpenAICompatibleProvider`.

3. **GitHub enrichment**: Requires `GITHUB_TOKEN` for higher rate limits. Optional but recommended. User must confirm if private GitHub data should be accessible.

## Proposed Destination Path

`/Users/chris/Documents/Workshop/job automation/just_get_me_a_job/backend/integrations/hiring_agent/`
