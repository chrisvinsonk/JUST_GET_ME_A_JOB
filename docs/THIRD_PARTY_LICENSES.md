# Third-Party Licenses

**Project:** just get me a job  
**Date:** 2026-12-02  

---

## Primary Reused Project: Hiring Agent

**Repository:** https://github.com/interviewstreet/hiring-agent  
**Commit:** `e0ece80339bb97f16730e430025b7c41b0ba20af` (branch: `main`)  
**License:** MIT (Copyright 2025 HackerRank)  
**Files reused:** See `docs/HIRING_AGENT_REUSE_AUDIT.md` for exact file mapping.

The MIT license permits copying, modification, and redistribution with attribution preserved. All copied files retain their original copyright/license headers.

---

## Hiring Agent Direct Dependencies

The following packages are listed in hiring-agent's `requirements.txt` and are required to run the copied evaluation pipeline:

| Package | Version | License | Notes |
|---------|---------|---------|-------|
| pymupdf | >=1.23.0 | AGPL-3.0 | **Strong copyleft** — see compliance note below |
| pydantic | ==2.11.7 | MIT | Compatible with MIT |
| requests | ==2.33.0 | Apache-2.0 | Compatible with MIT |
| pymupdf4llm | ==0.2.7 | AGPL-3.0 | **Strong copyleft** — see compliance note below |
| Jinja2 | ==3.1.6 | BSD-3-Clause | Compatible with MIT |
| google-generativeai | ==0.4.0 | Apache-2.0 | Compatible with MIT |
| python-dotenv | ==1.2.2 | MIT | Compatible with MIT |

---

## License Compliance Concern: AGPL-3.0

### Issue

`pymupdf` and `pymupdf4llm` are distributed under the **GNU Affero General Public License version 3.0 (AGPL-3.0)**, which is a strong copyleft license. This differs from the MIT license of the hiring-agent source code itself.

If AGPL-3.0 code is distributed as part of a larger work (e.g., as a dependency of just-get-me-a-job), the AGPL-3.0 may require the entire combined work to be released under AGPL-3.0. This could conflict with the project's MIT license and distribution model.

### Resolution Options

1. **Confirm AGPL-3.0 acceptance** — If the project is comfortable distributing under AGPL-3.0 or if the software is only used internally (not distributed), this concern is moot.

2. **Substitute PDF extraction library** — Replace `pymupdf`/`pymupdf4llm` with a permissively-licensed alternative:
   - `pdfplumber` (MIT)
   - `PyPDF2` (BSD-3-Clause)
   - `pdfminer.six` (MIT)
   - `pypdf` (BSD-3-Clause)

   This would require adapting `pdf.py` and `pymupdf_rag.py` from hiring-agent to use the alternative library. The evaluation logic itself would remain unchanged.

3. **Isolate AGPL-3.0 components** — Run the PDF extraction as a separate service with its own license boundary.

### Recommendation

Before proceeding with Phase 1 (source integration), the user should confirm:
- Is AGPL-3.0 acceptable for this project's distribution model?
- If not, which alternative PDF library should be used?

---

## Existing Project Dependencies

The following packages are already in `backend/requirements.txt` and are compatible with the MIT license:

| Package | Version | License |
|---------|---------|---------|
| fastapi | ==0.115.0 | MIT |
| uvicorn | ==0.34.0 | BSD-3-Clause |
| pydantic | ==2.10.0 | MIT |
| pydantic-settings | ==2.4.0 | MIT |
| sqlalchemy | ==2.0.36 | MIT |
| alembic | ==1.13.2 | MIT |
| psycopg2-binary | ==2.9.9 | LGPL-3.0 |
| redis | ==5.1.0 | MIT |
| celery | ==5.4.0 | BSD-3-Clause |
| python-dotenv | ==1.0.1 | MIT |
| python-multipart | ==0.0.9 | MIT |
| httpx | ==0.28.0 | BSD-3-Clause |
| pytest | ==8.3.0 | MIT |
| pytest-asyncio | ==0.24.0 | Apache-2.0 |

### Additional Dependencies Needed for Hiring Agent Integration

| Package | Version | License | Purpose |
|---------|---------|---------|---------|
| pymupdf | >=1.23.0 | AGPL-3.0 | PDF text extraction (from hiring-agent) |
| pymupdf4llm | ==0.2.7 | AGPL-3.0 | PDF-to-Markdown conversion (from hiring-agent) |
| Jinja2 | >=3.1.0 | BSD-3-Clause | Template rendering (from hiring-agent) |
| requests | >=2.31.0 | Apache-2.0 | HTTP client for GitHub API (from hiring-agent) |

> **Note:** `pydantic` is already a dependency of the existing project. The version may need to be aligned (existing: 2.10.0, hiring-agent: 2.11.7).

---

## Attribution Requirements

All copied files from hiring-agent must retain:
1. The MIT copyright notice and permission notice
2. Original file headers and docstrings
3. Reference to the repository URL and commit SHA
4. Statement that files are copied as-is under MIT license

See `docs/HIRING_AGENT_REUSE_AUDIT.md` for the complete file manifest with source/destination paths.
