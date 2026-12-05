# Third-Party Notices

## Career-Ops (reused subsystems)

The following subsystems are copied from Career-Ops
(https://github.com/career-ops-hq/career-ops), commit `40cf26200943605718322f15c71871041e50cb7a`, under the MIT License:

- Job discovery
- Intelligent matching
- Resume generation

Copyright (c) 2026 Santiago Fernández de Valderrama

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Career-Ops direct dependencies (package.json)

| Package | Version | License |
|---------|---------|---------|
| @google/generative-ai | ^0.24.1 | Apache-2.0 |
| dotenv | ^18.0.4 | BSD-2-Clause |
| js-yaml | ^5.3.0 | ISC |
| playwright | 1.65.1 | BSD-3-Clause |
| undici | ^7.30.0 | MIT |

## New project dependencies

- Python: FastAPI, SQLAlchemy, Alembic, Psycopg2, Redis, Celery, Pydantic, Python-dotenv (see `backend/requirements.txt`)
- Node.js: React, TypeScript, Vite (see `frontend/package.json`)

Please review each dependency's license for compliance obligations.
