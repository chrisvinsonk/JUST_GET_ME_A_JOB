# Story Bank — Master STAR+R Stories

Your reusable interview stories. Evaluations (Block F), `interview-prep` and `interview/debrief` add to this file; `npm run star`, `negotiation-roi.mjs` and `story-provenance-check.mjs` read it. Aim for 5-10 deep stories you can bend to almost any behavioral question, not 100 shallow ones.

## Entry format

Every story is a `### ` block in exactly this shape. The readers match it literally, so:

- One field per line, each starting with its bold label.
- `**A (Action):**` is required. A block without it is invisible to `npm run star`.
- The `### ` heading and the field labels stay in **English**, whatever language the story itself is written in.
- Never paste Block F table rows here. Turn each row into a block.
- Do not add a `**Provenance:**` line when writing from an evaluation: an evaluation does not get to vouch for its own figures. Without a marker, `story-provenance-check.mjs` sorts each figure by `cv.md`: `existing` when the same number appears there in context, `supportedByResume` when `cv.md` supports the fact but not the number, otherwise `derived-unverified`.
- When the user answers for a story's figures, add `**Provenance:**` followed by exactly one of `source: cv.md`, `user-stated YYYY-MM-DD` or `user-cannot-confirm`, alone on its line. Any text after the value makes the readers ignore the marker.
- Other single-line `**Label:** value` lines are allowed and ignored by the readers. Keep tables and `#`/`##` headings out of a story, since the readers stop at them, and keep code fences out too, since their content is skipped.

```markdown
### [Theme] Story Title
**Source:** Report #NNN — Company — Role
**S (Situation):** The context, in one line.
**T (Task):** What you were responsible for.
**A (Action):** What you did, specifically.
**R (Result):** What changed, with figures only if they are in cv.md.
**Reflection:** What you learned or would do differently.
**Best for questions about:** leadership, ambiguity, stakeholder conflict
```

## Stories

### [Deployment] Five applications to production
**Source:** Report #022 — BlackRock — AI/ML Engineer, Aladdin Data, VP
**S (Situation):** LEAP India Limited runs UAT and production releases across a large enterprise application estate.
**T (Task):** Move UAT work into production without breaking live services.
**A (Action):** Ran releases with Docker, PM2, Nginx and Cloudflare, with backup, rollback and health checks.
**R (Result):** Moved five applications to production and supported two Android pilot releases.
**Reflection:** Release discipline is repeatable, so I would document it as a standard before scaling it.
**Best for questions about:** deployment reliability, SDLC standards, production ownership

### [Ownership] 71-repository estate ownership
**Source:** Report #022 — BlackRock — AI/ML Engineer, Aladdin Data, VP
**S (Situation):** LEAP India Limited maintains a large enterprise estate across backend, identity and integration systems.
**T (Task):** Keep delivery moving across 32 responsibility domains.
**A (Action):** Owned technical delivery across 71 repositories and six Linux servers, and drove code reviews, architecture decisions and branching governance.
**R (Result):** Delivery ownership across 71 repositories, 32 responsibility domains and six Linux servers on AWS, Azure and on-premises infrastructure.
**Reflection:** Governance is what makes a broad estate tractable.
**Best for questions about:** code contribution, architecture decisions, scope of ownership

### [AI platform] 16-repository AI platform
**Source:** Report #022 — BlackRock — AI/ML Engineer, Aladdin Data, VP
**S (Situation):** Enterprise AI work at LEAP India Limited was spread across retrieval, ingestion and document extraction needs.
**T (Task):** Add reusable AI services for enterprise use cases.
**A (Action):** Contributed FastAPI retrieval and ingestion services and extraction services behind a central Azure OpenAI gateway with credential isolation and usage logging.
**R (Result):** A 16-repository AI platform with a reusable chat widget and invoice, PO and KYC extraction services.
**Reflection:** I would want clearer production SLAs for the AI services before calling them production-grade.
**Best for questions about:** production AI systems, RAG, Azure OpenAI, credential isolation

### [Integration] B2B developer portal and SAP workflows
**Source:** Report #022 — BlackRock — AI/ML Engineer, Aladdin Data, VP
**S (Situation):** Partners needed secure onboarding and automated document workflows.
**T (Task):** Build APIs and EDI/SFTP integration with SAP CPI.
**A (Action):** Built a B2B developer portal and API integration platform with REST APIs and JWT authentication, and automated EDI and SFTP workflows integrated with SAP CPI.
**R (Result):** Secure partner onboarding and automated workflows in production.
**Reflection:** Domain constraints drive the design more than the framework does.
**Best for questions about:** partner integration, domain experts, SAP CPI, API design

### [Leadership] Team and intern mentoring
**Source:** Report #022 — BlackRock — AI/ML Engineer, Aladdin Data, VP
**S (Situation):** 7-8 developers and four interns needed direction across shared delivery work.
**T (Task):** Keep reviews, architecture decisions and releases aligned.
**A (Action):** Drove code reviews, architecture decisions, releases and branching governance.
**R (Result):** Led a team of 7-8 developers and mentored four interns.
**Reflection:** Explaining tradeoffs early prevents rework late.
**Best for questions about:** leadership, communication, mentoring, stakeholder consensus

### [Infrastructure] Six Linux servers across AWS, Azure and on-prem
**Source:** Report #022 — BlackRock — AI/ML Engineer, Aladdin Data, VP
**S (Situation):** Services had to run across AWS, Azure and on-premises infrastructure.
**T (Task):** Match workloads to available enterprise resources.
**A (Action):** Used Docker, PM2, Nginx and Cloudflare on six Linux servers with backup, rollback and health checks.
**R (Result):** Delivery across six Linux servers on AWS, Azure and on-premises infrastructure.
**Reflection:** I would separate on-prem proof from managed-cloud work when asked about cloud-free deployment.
**Best for questions about:** containerized deployment, compute matching, cloud tradeoffs

### [R&D] Local LLM and GPU inference
**Source:** Report #022 — BlackRock — AI/ML Engineer, Aladdin Data, VP
**S (Situation):** The team needed to evaluate local LLM use for enterprise cases.
**T (Task):** Set up inference environments for R&D.
**A (Action):** Set up local LLM and GPU inference environments for enterprise use cases.
**R (Result):** R&D-stage environments for enterprise use cases.
**Reflection:** Academic grounding is not the same as production model training, and I would say so.
**Best for questions about:** emerging AI evaluation, NLP fundamentals, honest gap framing

### [Platform] Enterprise IAM platform
**Source:** Report #022 — BlackRock — AI/ML Engineer, Aladdin Data, VP
**S (Situation):** Enterprise applications lacked shared login and provisioning.
**T (Task):** Add SSO, MFA, RBAC and SCIM across the estate.
**A (Action):** Built an IAM platform with SSO, email OTP MFA, OAuth 2.0, OIDC, RBAC and SCIM provisioning.
**R (Result):** Adopted across RFID, customer portal, API integrations portal and other enterprise applications.
**Reflection:** Shared identity reduces repeated security work.
**Best for questions about:** identity platforms, OAuth 2.0, cross-application adoption

### [Full-stack] Six-tier RFID asset-tracking platform
**Source:** Report #092 — Pearson — Software Engineer II
**S (Situation):** A digital-first Track and Trace implementation needed production tracking of physical assets across handheld scanners and the web.
**T (Task):** Contribute to a full-stack platform spanning device and browser tiers.
**A (Action):** Contributed to a six-tier RFID asset-tracking platform built with AdonisJS, React, React Native and handheld scanners.
**R (Result):** Deployed in production for the Track and Trace implementation of physical assets.
**Reflection:** Device and web clients share the same delivery discipline; I would surface that end-to-end view earlier in interviews.
**Best for questions about:** full-stack delivery, multi-tier applications, production rollout

### [CI/CD] GitHub Actions release governance
**Source:** Report #092 — Pearson — Software Engineer II
**S (Situation):** Releases across a large repository estate needed repeatable controls.
**T (Task):** Keep branching and delivery consistent across the estate.
**A (Action):** Used Git and GitHub Actions while driving code reviews, architecture decisions, releases and branching governance.
**R (Result):** Releases governed across 71 repositories.
**Reflection:** Tool names differ between employers, but the review and release discipline transfers; I would say that plainly rather than claiming Jenkins.
**Best for questions about:** CI/CD, release governance, tool transferability
