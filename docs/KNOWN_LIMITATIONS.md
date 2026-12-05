# Known Limitations — just get me a job

**Last updated:** 2026-12-02

## Architecture

1. **Monolith only** — Backend and frontend are deployed together via Docker Compose. No service-level scaling or independent deployment yet. This is intentional for the first usable release.
2. **Node.js dependency for integrated subsystems** — The three integrated subsystems (discovery, matching, resume) are Node.js scripts invoked from Python via `subprocess`. A Node.js runtime must be available. This is a deliberate trade-off to preserve the subsystems as-is.
3. **Single candidate profile** — The current API assumes a single candidate profile (no multi-user auth). Authentication/authorization is not yet implemented.

## Subsystems

4. **Subsystems integrated as-is** — No refactoring, renaming, or behavior changes inside integrated code. Any bugs or limitations in the original subsystems are preserved. Fixes should go in adapters, not integrated files.
5. **Resume generation requires Playwright Chromium** — PDF generation uses Playwright, which needs a Chromium browser. In headless environments (CI, some servers), this may require `--with-deps` and a display.
6. **Matching is zero-LLM where possible** — The integrated matcher uses keyword/skill matching without LLM tokens. LLM-based evaluation (optional via `openai-eval.mjs` etc.) is not wired in.

## Data

7. **No data migration yet** — Historical data migration is required but not yet implemented. The export/import utility, dry-run, and reconciliation are pending user approval.
8. **Artifact storage is local only** — Artifacts are stored in a configurable local directory. No S3/cloud storage yet.

## Integrations

9. **Gmail/Inbox integration not implemented** — OAuth setup, least-privilege scopes, reply classification, and disconnect/deletion are stubbed. Requires explicit user consent before enabling.
10. **ATS adapters not implemented** — No official ATS API integrations yet. Browser-assisted workflow (Playwright) is planned but not built.
11. **Email provider draft creation not implemented** — Only local draft tracking is available. Provider integration (Gmail draft API, etc.) requires OAuth authorization.

## Testing

12. **Baseline tests not run** — The source checkout has 1,367 test files; baseline results have not been recorded. The new project's tests are not yet written.
13. **No frontend tests** — React frontend is not yet built; no frontend test suite exists.

## Security

14. **No authentication** — No login, sessions, or access control. The app is intended for single-user local deployment.
15. **SECRET_KEY default is insecure** — `dev-secret-change-in-production` must be changed before any production use.

## Legal

16. **Trademark separate** — The MIT license covers code, not the name/brand. This project uses "just get me a job" and makes no affiliation claims.
