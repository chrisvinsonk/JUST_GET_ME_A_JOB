# Subsystem Integration Audit

**Project:** just get me a job  
**Source:** previous system  
**Source root:** `/Users/chris/Documents/Workshop/job automation/`  
**Source commit:** `40cf26200943605718322f15c71871041e50cb7a` (branch: `main`)  
**Source license:** MIT (see `LEGAL_DISCLAIMER.md` section 9, `LICENSE`)  
**Audit date:** 2026-12-02  
**Auditor:** OpenCode  
**Integration approved:** Yes — user approved on 2026-12-02  

---

## License Finding

The previous system is distributed under the **MIT License** (Copyright 2026 Santiago Fernández de Valderrama). The MIT license permits copying, modification, merging, publishing, distribution, sublicensing, and sale, provided the original copyright and permission notice are included in all copies or substantial portions of the Software. Integrating the three subsystems into a separate, independently runnable project is therefore permitted.

**Attribution obligations:**
- Preserve the MIT copyright notice and permission notice in all integrated files.
- Preserve original copyright/license headers in source files.
- Document integration in `THIRD_PARTY_NOTICES.md` and `docs/SUBSYSTEMS_MANIFEST.md` (this audit).
- The previous system's name and brand are separate from the MIT license (see `LEGAL_DISCLAIMER.md` section 10); this project uses the display name "just get me a job" and does not claim endorsement or affiliation.

---

## Subsystem 1: Job Discovery

| Item | Detail |
|------|--------|
| **Source paths** | `scan.mjs`, `discover-ats.mjs`, `discover-new-companies.mjs`, `scan-ats-full.mjs` |
| **Provider scripts** | ~130 files under `providers/` (e.g., `greenhouse.mjs`, `lever.mjs`, `ashby.mjs`, `workday.mjs`, plus ATS-specific and job-board scrapers) |
| **Shared helper modules** | `providers/_http.mjs`, `providers/_http-cache.mjs`, `providers/_registry.mjs`, `providers/_trust-validator.mjs`, `providers/_types.js`, `providers/_ids.mjs`, `providers/_safe-url.mjs`, `providers/_workplace-type.mjs`, `providers/_country.mjs`, `providers/_department-team.mjs`, `providers/_employment-type.mjs`, `providers/_salary-text.mjs`, `providers/_html-to-text.mjs`, `providers/_json-ld.mjs`, `providers/_dns-cache.mjs`, `providers/_ip-guard.mjs`, `providers/_tls-connect.mjs` |
| **Library dependencies** | `lib/yaml-document.mjs`, `lib/cli-flags.mjs`, `lib/location-filter-override.mjs`, `lib/rename-retry.mjs` |
| **Core modules** | `tracker-parse.mjs`, `tracker-utils.mjs`, `pipeline-lock.mjs`, `portal-health-lock.mjs`, `fingerprint-core.mjs`, `listing-fingerprint.mjs`, `title-keywords.mjs`, `path-resolver.mjs`, `provider-id-cache.mjs`, `verify-portals.mjs`, `validate-portals.mjs`, `robots-check.mjs`, `posting-guard.mjs`, `precheck-duplicate.mjs`, `detect-reposts.mjs` |
| **Entry point** | `node scan.mjs` (scan all enabled companies), `node discover-ats.mjs --in <file> --write` (resolve companies to ATS boards) |
| **Configuration** | `portals.yml` (tracked_companies), `data/blacklist.md`, `CAREER_OPS_PORTALS` env override |
| **External dependencies** | `playwright` (Chromium, `--verify`), `undici` (HTTP), `js-yaml` (YAML), `dotenv` |
| **Transitive internal deps** | See shared helper modules and library dependencies above |
| **Test coverage** | `tests/providers/*.test.mjs` (per-provider tests), `tests/ats-ssrf-hardening.test.mjs`, cross-provider shared tests |
| **Behavior preserved as-is** | Yes — zero LLM tokens, zero auth, pure HTTP + JSON scanning; provider plugin interface unchanged |

## Subsystem 2: Intelligent Matching

| Item | Detail |
|------|--------|
| **Source paths** | `match-star.mjs`, `role-matcher.mjs`, `jd-skill-gap.mjs`, `prescore.mjs`, `skill-extract.mjs`, `keyword-match.mjs`, `jd-similarity.mjs`, `jd-years.mjs` |
| **Core modules** | `lib/story-bank.mjs`, `story-provenance-check.mjs`, `cv-payload-facts.mjs`, `cv-payload-schema.mjs`, `cv-markdown.mjs`, `cv-section-aliases.mjs`, `path-resolver.mjs`, `local-today.mjs`, `parse-date.mjs` |
| **Entry point** | `node match-star.mjs "<question>" [--jd <file>] [--top <n>]`, `node prescore.mjs`, `node role-matcher.mjs` |
| **Configuration** | `config/cv-facts.json`, `cv.md`, `interview-prep/story-bank.md`, `modes/oferta.md` (A-H Evaluation prompt) |
| **External dependencies** | None (pure Node.js; LLM integration via optional `openai-eval.mjs`/`ollama-eval.mjs`/`gemini-eval.mjs`) |
| **Transitive internal deps** | See core modules above |
| **Test coverage** | `tests/` — CV fact checks, section alias checks, keyword matching, title filtering tests |
| **Behavior preserved as-is** | Yes — zero-LLM scoring where possible; provenance tracking for figures; no fabrication |

## Subsystem 3: Resume Generation

| Item | Detail |
|------|--------|
| **Source paths** | `generate-pdf.mjs`, `generate-cover-letter.mjs`, `build-cv-html.mjs`, `build-cv-latex.mjs`, `cv-templates.mjs`, `cv-title-check.mjs`, `cv-voice.mjs`, `cv-sync-check.mjs`, `cv-experience-order.mjs` |
| **Template assets** | `templates/` (CV/cover-letter HTML/LaTeX templates), `fonts/` |
| **Core modules** | `lib/cv-payload-schema.mjs`, `lib/cv-payload-facts.mjs`, `lib/page-format.mjs`, `lib/theme-style.mjs`, `lib/template-manifest.mjs`, `lib/pdf-server.mjs`, `lib/img-to-pdf.mjs`, `lib/latex-content.mjs`, `lib/latex-escape.mjs` |
| **Entry point** | `node generate-pdf.mjs <input.html> <output.pdf> [--format=letter\|a4] [--strict-fact-check] [--skip-fact-check]` |
| **Configuration** | `config/profile.yml` (cv.output_format, cv.template), `config/cv-facts.json`, `cv.md`, `data/templates/` |
| **External dependencies** | `playwright` (Chromium, HTML → PDF) |
| **Transitive internal deps** | See core modules and template assets above |
| **Test coverage** | `tests/*cv*.test.mjs`, `tests/*pdf*.test.mjs`, `tests/*latex*.test.mjs`, visual tests via `playwright.cv.config.mjs` |
| **Behavior preserved as-is** | Yes — fact-gated CV generation, section-order guard, page-budget guard, consent footer |

---

## Compatibility Changes

No changes were made inside integrated subsystems. Behavior, prompts, scoring, templates, and internal function names are preserved as-is. Thin adapter/wrapper code was added in `backend/app/services/` to translate between previous system internal schemas and the new canonical schemas (see `docs/SUBSYSTEMS_MANIFEST.md`). No compatibility changes inside integrated subsystems were required.

---

## Baseline Test Results

Baseline tests were **not executed** during this audit (1,367 test files under `tests/`; full suite run via `node test-all.mjs`). Baseline results will be recorded here after execution. The source checkout working tree is **dirty** (19 modified files), which may affect test reproducibility.

---

## Proposed Sibling Project Path

`/Users/chris/Documents/Workshop/job automation/just_get_me_a_job/`

**Stack:** Python + FastAPI (backend), React + TypeScript (frontend), PostgreSQL (database), SQLAlchemy + Alembic (ORM/migrations), Redis + Celery (background tasks), Playwright (browser assistance), Docker Compose (local deployment).

## Blockers Requiring User Decision

None. The MIT license permits reuse with attribution preserved. Copying may proceed.
