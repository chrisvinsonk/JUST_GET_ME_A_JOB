# Subsystems Manifest — Integrated Subsystems in just get me a job

**Source commit:** `40cf26200943605718322f15c71871041e50cb7a`  
**License:** MIT (attribution preserved)  
**Integration rule:** Files integrated as-is; no refactoring, renaming, prompt changes, scoring changes, or template changes inside integrated subsystems. Integration via thin adapters/wrappers only.

---

## 1. Job Discovery

### Source → Copied mapping

| Source path (previous system) | Copied path (just-get-me-a-job) | Notes |
|--------------------------|---------------------------------|-------|
| `scan.mjs` | `subsystems/discovery/scan.mjs` | Entry point; adapter in `backend/app/services/discovery/` |
| `discover-ats.mjs` | `subsystems/discovery/discover-ats.mjs` | Company → ATS board resolution |
| `discover-new-companies.mjs` | `subsystems/discovery/discover-new-companies.mjs` | Candidate list from scan history |
| `scan-ats-full.mjs` | `subsystems/discovery/scan-ats-full.mjs` | Full ATS scan with seeds |
| `providers/*.mjs` (~130 files) | `subsystems/discovery/providers/` | All ATS/job-board provider scripts |
| `providers/_*.mjs` (shared helpers) | `subsystems/discovery/providers/` | Shared HTTP, cache, registry, trust, etc. |
| `providers/_types.js` | `subsystems/discovery/providers/_types.js` | Provider type definitions |
| `lib/yaml-document.mjs` | `subsystems/discovery/lib/yaml-document.mjs` | YAML loading |
| `lib/cli-flags.mjs` | `subsystems/discovery/lib/cli-flags.mjs` | CLI flag parsing |
| `lib/location-filter-override.mjs` | `subsystems/discovery/lib/location-filter-override.mjs` | Location filtering |
| `lib/rename-retry.mjs` | `subsystems/discovery/lib/rename-retry.mjs` | Atomic file rename |
| `tracker-parse.mjs` | `subsystems/discovery/tracker-parse.mjs` | Tracker row parsing |
| `tracker-utils.mjs` | `subsystems/discovery/tracker-utils.mjs` | Company normalization, dedup |
| `pipeline-lock.mjs` | `subsystems/discovery/pipeline-lock.mjs` | Pipeline concurrency lock |
| `portal-health-lock.mjs` | `subsystems/discovery/portal-health-lock.mjs` | Portal health lock |
| `fingerprint-core.mjs` | `subsystems/discovery/fingerprint-core.mjs` | Text fingerprinting |
| `listing-fingerprint.mjs` | `subsystems/discovery/listing-fingerprint.mjs` | Job listing fingerprint |
| `title-keywords.mjs` | `subsystems/discovery/title-keywords.mjs` | Title keyword compilation |
| `path-resolver.mjs` | `subsystems/discovery/path-resolver.mjs` | Data root resolution |
| `provider-id-cache.mjs` | `subsystems/discovery/provider-id-cache.mjs` | Provider ID cache |
| `verify-portals.mjs` | `subsystems/discovery/verify-portals.mjs` | Portal verification |
| `validate-portals.mjs` | `subsystems/discovery/validate-portals.mjs` | Portal validation |
| `robots-check.mjs` | `subsystems/discovery/robots-check.mjs` | robots.txt checking |
| `posting-guard.mjs` | `subsystems/discovery/posting-guard.mjs` | Untrusted content guard |
| `precheck-duplicate.mjs` | `subsystems/discovery/precheck-duplicate.mjs` | Duplicate precheck |
| `detect-reposts.mjs` | `subsystems/discovery/detect-reposts.mjs` | Repost detection |

### Entry points (translated via adapter)

- `scan.mjs` → `backend/app/services/discovery/adapter.py` → `DiscoveryService.scan_all()`
- `discover-ats.mjs` → `backend/app/services/discovery/adapter.py` → `DiscoveryService.discover_ats(companies)`

### Configuration

- `portals.yml` → mirrored in `data/portals.yml` (user-editable)
- `data/blacklist.md` → mirrored in `data/blacklist.md`

### Tests

- `tests/providers/*.test.mjs` → copied to `backend/tests/discovery/`
- Cross-provider tests → copied to `backend/tests/discovery/`

---

## 2. Intelligent Matching

### Source → Copied mapping

| Source path (previous system) | Copied path (just-get-me-a-job) | Notes |
|--------------------------|---------------------------------|-------|
| `match-star.mjs` | `subsystems/matching/match-star.mjs` | STAR story matching |
| `role-matcher.mjs` | `subsystems/matching/role-matcher.mjs` | Role matching |
| `jd-skill-gap.mjs` | `subsystems/matching/jd-skill-gap.mjs` | JD skill gap analysis |
| `prescore.mjs` | `subsystems/matching/prescore.mjs` | Pre-scoring |
| `skill-extract.mjs` | `subsystems/matching/skill-extract.mjs` | Skill extraction |
| `keyword-match.mjs` | `subsystems/matching/keyword-match.mjs` | Keyword matching |
| `jd-similarity.mjs` | `subsystems/matching/jd-similarity.mjs` | JD similarity |
| `jd-years.mjs` | `subsystems/matching/jd-years.mjs` | JD years analysis |
| `lib/story-bank.mjs` | `subsystems/matching/lib/story-bank.mjs` | Story bank parsing |
| `story-provenance-check.mjs` | `subsystems/matching/story-provenance-check.mjs` | Provenance classification |
| `cv-payload-facts.mjs` | `subsystems/matching/cv-payload-facts.mjs` | CV fact payload |
| `cv-payload-schema.mjs` | `subsystems/matching/cv-payload-schema.mjs` | CV payload schema |
| `cv-markdown.mjs` | `subsystems/matching/cv-markdown.mjs` | CV markdown handling |
| `cv-section-aliases.mjs` | `subsystems/matching/cv-section-aliases.mjs` | CV section aliases |
| `path-resolver.mjs` | `subsystems/matching/path-resolver.mjs` | Data root resolution |
| `local-today.mjs` | `subsystems/matching/local-today.mjs` | Local date |
| `parse-date.mjs` | `subsystems/matching/parse-date.mjs` | Date parsing |

### Entry points (translated via adapter)

- `match-star.mjs` → `backend/app/services/matching/adapter.py` → `MatchingService.match_star(question, jd?)`
- `prescore.mjs` → `backend/app/services/matching/adapter.py` → `MatchingService.prescore(job, profile)`
- `role-matcher.mjs` → `backend/app/services/matching/adapter.py` → `MatchingService.match_role(job, profile)`

### Configuration

- `config/cv-facts.json` → `data/config/cv-facts.json`
- `cv.md` → user profile layer (separate from code)
- `interview-prep/story-bank.md` → user data layer

### Tests

- Matching-related test files from `tests/` → `backend/tests/matching/`

---

## 3. Resume Generation

### Source → Copied mapping

| Source path (previous system) | Copied path (just-get-me-a-job) | Notes |
|--------------------------|---------------------------------|-------|
| `generate-pdf.mjs` | `subsystems/resume/generate-pdf.mjs` | HTML → PDF via Playwright |
| `generate-cover-letter.mjs` | `subsystems/resume/generate-cover-letter.mjs` | Cover letter generation |
| `build-cv-html.mjs` | `subsystems/resume/build-cv-html.mjs` | CV HTML builder |
| `build-cv-latex.mjs` | `subsystems/resume/build-cv-latex.mjs` | CV LaTeX builder |
| `cv-templates.mjs` | `subsystems/resume/cv-templates.mjs` | Template resolution |
| `cv-title-check.mjs` | `subsystems/resume/cv-title-check.mjs` | CV title verification |
| `cv-voice.mjs` | `subsystems/resume/cv-voice.mjs` | CV voice/style |
| `cv-sync-check.mjs` | `subsystems/resume/cv-sync-check.mjs` | CV sync check |
| `cv-experience-order.mjs` | `subsystems/resume/cv-experience-order.mjs` | Experience ordering |
| `templates/` | `subsystems/resume/templates/` | CV/cover-letter templates |
| `fonts/` | `subsystems/resume/fonts/` | Font assets |
| `lib/cv-payload-schema.mjs` | `subsystems/resume/lib/cv-payload-schema.mjs` | CV payload schema |
| `lib/cv-payload-facts.mjs` | `subsystems/resume/lib/cv-payload-facts.mjs` | CV fact payload |
| `lib/page-format.mjs` | `subsystems/resume/lib/page-format.mjs` | Page format |
| `lib/theme-style.mjs` | `subsystems/resume/lib/theme-style.mjs` | Theme styling |
| `lib/template-manifest.mjs` | `subsystems/resume/lib/template-manifest.mjs` | Template manifest |
| `lib/pdf-server.mjs` | `subsystems/resume/lib/pdf-server.mjs` | PDF server |
| `lib/img-to-pdf.mjs` | `subsystems/resume/lib/img-to-pdf.mjs` | Image to PDF |
| `lib/latex-content.mjs` | `subsystems/resume/lib/latex-content.mjs` | LaTeX content |
| `lib/latex-escape.mjs` | `subsystems/resume/lib/latex-escape.mjs` | LaTeX escaping |

### Entry points (translated via adapter)

- `generate-pdf.mjs` → `backend/app/services/resume/adapter.py` → `ResumeService.generate_pdf(input, output, options)`
- `generate-cover-letter.mjs` → `backend/app/services/resume/adapter.py` → `ResumeService.generate_cover_letter(payload)`
- `build-cv-html.mjs` → `backend/app/services/resume/adapter.py` → `ResumeService.build_cv_html(payload)`
- `build-cv-latex.mjs` → `backend/app/services/resume/adapter.py` → `ResumeService.build_cv_latex(payload)`

### Configuration

- `config/profile.yml` → `data/config/profile.yml`
- `config/cv-facts.json` → `data/config/cv-facts.json`
- `cv.md` → user profile layer

### Tests

- Resume-related test files from `tests/` → `backend/tests/resume/`

---

## Adapter Architecture

Each subsystem has a thin Python adapter in `backend/app/services/{subsystem}/adapter.py` that:

1. Invokes the copied Node.js script via `subprocess` (or imports logic where feasible).
2. Translates previous system internal schemas to the new canonical schemas (`app/schemas/`).
3. Preserves all copyright/license headers and notices.
4. Does not modify any copied file.

No runtime import from external checkout — the new project is independently runnable.
