# Workday handoff answer sheet — 2026-11-28

For reports **001, 014, 015, 016, 018, 019, 022** — all seven roles are on Workday/SSO
hosts and are handed off to your signed-in Chrome
(config/profile.yml → `apply.handoff_hosts`). Accenture #14–#16 were submitted
by Chris; #001, #018 and #019 remain blocked by Workday outages. Every value
comes from `cv.md`, `config/profile.yml` or what you confirmed in this session.
Do not add a skill, metric or project that is not in those files.

## Live form progress (2026-11-28)

| # | State | Note |
|---|---|---|
| 001 Priceline R5895 | **Blocked — tenant outage after restart** | Original apply URL, job posting and `wday/cxs` API all redirect to `static.community.workday.com/maintenance-page.html` ("Workday is currently unavailable"). Earlier session had 502/500 on resume upload and save endpoints. Not closed; retry when the tenant returns. |
| 015 Accenture ATCI-5803526-S2071503-1 | ✅ **Submitted by Chris** | Candidate Home shows a submitted date; portal status "No Longer Under Consideration". Tracker #15 Applied, follow-up 2026-12-05. Exact values in `reports/015-accenture-full-stack-engineer-2026-11-28.md`. |
| 014 Accenture ATCI-5897006-S2076498-1 | ✅ **Submitted — confirmed in portal** | Form filled to Review with Submit available; later browser check found the application submitted and "No Longer Under Consideration". Assistant did not click Submit. Tracker #14 Applied, follow-up 2026-12-05. Real score 2.5/5; JD body says Bengaluru despite ATS Mumbai. |
| 016 Accenture R00329374 | ✅ **Submitted by Chris** | Candidate Home shows a submitted date; portal status "No Longer Under Consideration". Chris made his own AI-screening choice. Tracker #16 Applied, follow-up 2026-12-05. |
| 018, 019 Newfold/Bluehost | **Blocked — Workday tenant outage** | Both req URLs redirect to `static.community.workday.com/maintenance-page.html` ("Workday is currently unavailable", service interruption). Not closed; retry later. |
| 020 Prodigal (Greenhouse) | ✅ **Submitted by Chris** | Tailored PDF attached; salary bands 9–12 / 15–18 LPA; 2 professional years; 5-day Powai office = Yes. Exact values in `reports/020-...md`. Tracker #20 Applied, follow-up 2026-12-05. |
| 021 Abbott (Phenom) | ✅ **Submitted by Chris** | Form was filled to Review, then reset to step 1 when its tab closed; a fresh OTP was sent and Chris completed and submitted it himself. Confirmation page: "You have already applied for AI Engineer (31164947)". Exact values in `reports/021-...md`; tracker #21 Applied, follow-up 2026-12-05. |
| 022 BlackRock (Workday) | ✅ **Submitted by Chris** | Signed in; all 4 steps saved, step 5 Review with tailored PDF attached. Chris confirmed work authorization Yes, visa support No, personal relationship No, gender Male, and the required Terms acknowledgement; voluntary demographics left blank. **Chris clicked Submit on 2026-11-28.** Exact values in `reports/022-...md`; tracker #22 Applied, follow-up 2026-12-05. |

**Credential note:** Accenture and Bluehost/Newfold use site-specific passwords from
the credentials file; the generic Workday password does not work there. Do not
print or share the password values.

## Per-req handoff table

| # | Role / req | Apply URL | Tailored PDF |
|---|---|---|---|
| 001 | Priceline — Staff Platform Engineer, R5895 | https://priceline.wd1.myworkdayjobs.com/Priceline/job/Mumbai/Senior-Platform-Engineer_R5895/apply | `output/001-priceline-cv-chris-vinson-kunnankada-2026-11-27.pdf` |
| 014 | Accenture — Custom Software Engineer, ATCI-5897006-S2076498-1 | https://accenture.wd103.myworkdayjobs.com/accenturecareers/job/Mumbai/Custom-Software-Engineer_ATCI-5897006-S2076498-1 | `output/014-accenture-cv-chris-vinson-kunnankada-2026-11-28.pdf` |
| 015 | Accenture — Full Stack Engineer, ATCI-5803526-S2071503-1 | https://accenture.wd103.myworkdayjobs.com/accenturecareers/job/Mumbai/Full-Stack-Engineer_ATCI-5803526-S2071503-1 | `output/015-accenture-cv-chris-vinson-kunnankada-2026-11-28.pdf` |
| 016 | Accenture — AI_API Engineer, Associate Manager, R00329374 | https://accenture.wd103.myworkdayjobs.com/accenturecareers/job/Mumbai-MDC2B/AI-API-Engineer---Agentic-AI-Solutions---Associate-Manager_R00329374 | `output/016-accenture-cv-chris-vinson-kunnankada-2026-11-28.pdf` |
| 018 | Newfold/Bluehost — Senior Software Engineer, R15386-1 | https://web.wd1.myworkdayjobs.com/ExternalCareerSite/job/Mumbai-India/Senior-Software-Engineer_R15386-1 | `output/018-bluehost-cv-chris-vinson-kunnankada-2026-11-28.pdf` |
| 019 | Newfold/Bluehost — Software Engineer, R15387 | https://web.wd1.myworkdayjobs.com/ExternalCareerSite/job/Mumbai-India/Software-Engineer_R15387 | `output/019-bluehost-cv-chris-vinson-kunnankada-2026-11-28.pdf` |
| 020 | Prodigal — Forward Deployed Engineer - AI Agents, req 56 | https://job-boards.greenhouse.io/prodigal/jobs/5261059007 | `output/020-prodigal-cv-chris-vinson-kunnankada-2026-11-28.pdf` |
| 021 | Abbott — AI Engineer, req 31164947 | https://www.jobs.abbott/us/en/apply?jobSeqNo=ABLAUS31164947ENUSEXTERNAL | `output/021-abbott-cv-chris-vinson-kunnankada-2026-11-28.pdf` |
| 022 | BlackRock — AI/ML Engineer, Aladdin Data, VP, R267163 | https://blackrock.wd1.myworkdayjobs.com/en-US/BlackRock_Professional/job/Mumbai-India/AI-ML-Engineer--Aladdin-Data--VP_R267163/apply | `output/022-blackrock-cv-chris-vinson-kunnankada-2026-11-28.pdf` |

## Identity and contact

| Field | Value |
|---|---|
| Full legal name | Chris Vinson Kunnankada |
| Email | chrisvinsonk@gmail.com |
| Phone | +91 7483188218 |
| LinkedIn | linkedin.com/in/chris-vinson-kunnankada |
| GitHub | github.com/chrisvinsonk |
| Portfolio | chris.kunnankada.in |
| Current location | Mumbai, India (Asia/Kolkata) |

## Address (confirmed 2026-11-28)

| Field | Value |
|---|---|
| Line 1 | 902, Dheeraj Valley Tower |
| Line 2 | Mohan Gokhale Road, Goregaon East |
| City | Mumbai |
| State | Maharashtra |
| Postal code | 400063 |
| Country | India |

## Declarations — answer from confirmed facts

| Question type | Answer |
|---|---|
| Authorised to work in India | **Yes** |
| Need visa sponsorship outside India | **No** |
| Will now or in future require sponsorship | **No** (for India roles) |
| Over 18 | **Yes** |
| Previously employed by this employer | **No** |
| Post-employment / non-compete restrictions | **No restrictions** (you confirmed 2026-11-28) |
| Relocation required | **No** — Mumbai on-site/hybrid or fully remote open to India only |
| Disability / veteran / ethnicity / other self-identification | **Leave blank** — never auto-answered. Exception: on BlackRock #022, Chris explicitly chose gender **Male** and approved the required Terms acknowledgement; no other self-ID field was filled. |

## Experience and compensation

| Field | Value |
|---|---|
| Professional experience | **2 years** (LEAP India Limited, 12/2024–present) |
| Internship | 4 months — do **not** count as professional tenure |
| Notice period | **60 days** |
| Current CTC | **10 LPA** (state only if the form asks) |
| Target compensation | **15 LPA** (your target, not an employer band) |

## Education

- **Degree:** B.E. in Artificial Intelligence and Machine Learning
- **Institution:** New Horizon College of Engineering (VTU), Bengaluru, India
- **Year:** 2024 · **CGPA:** 9.41 / 10
- BlackRock Workday's school picker rendered "No Items." although its own search
  API returned the school; **New Horizon College of Engineering** was selected by
  its real Workday ID (`131d7f8fcf9f01e4aae9fba5ae50186d`) through the picker.
  Field of Study **Artificial Intelligence** was selected from the prompt list.
  Degree reads "Undergraduate Degree" and GPA "9.41 / 10" in Review.

## Skills truth table

**Claim only what `cv.md` lists:** Python, TypeScript, JavaScript, SQL, Bash,
Java; FastAPI, Node.js, Express.js, AdonisJS, REST, API design, microservices,
OAuth 2.0, OIDC, JWT, SCIM, RBAC; React, Vite, Tailwind CSS, React Native;
LLM integration, Azure OpenAI, RAG, FAISS, Qdrant, OCR, document extraction,
Pandas, ETL; MySQL, Redis, Elasticsearch, SAP HANA, Amazon S3; AWS EC2, Azure,
Docker, PM2, Nginx, Cloudflare, Linux, CI/CD, Git, GitHub Actions; SAP S/4HANA,
SAP CPI, OData, Datasphere, SAP Analytics Cloud, EDI, SFTP; VS Code, Cursor,
GitHub Copilot, Ollama.

**Answer "No" / leave unclaimed (you confirmed 2026-11-28):** Spring Boot,
shipped Java services, agent frameworks, eval loops. Also do not claim 3+,
5+, 6+ or 7+ years of experience, database internals, Rust, Kubernetes/OKD,
NextJS, or OSS authorship.

## Generic "additional information" answer

> I'm a Mumbai-based backend and full-stack engineer with 2 years of professional
> experience at LEAP India, where I own delivery across a 71-repository estate,
> lead 7-8 developers and four interns, and ship REST/JWT APIs, SAP integrations
> and AI services into production. I'm applying with my real tenure — the
> four-month internship is not counted — and I'm happy to discuss the experience
> gap openly. My notice period is 60 days and I'm not seeking relocation or
> sponsorship.

## Per-req cautions — all gates cleared by candidate override 2026-11-28

You instructed: proceed with applying regardless of scores or flags. The notes
below are for your awareness only; none is a hold. The factual gaps remain real
and are stated here so nothing is hidden.

- **001 — Staff Platform Engineer (R5895):** 2.5/5; 7+ yrs Terraform/GCP/Kubernetes
  MLOps platform ownership vs your 2 yrs. Mumbai hybrid 2 days. PDF is an honest
  reuse of the source-backed Priceline CV — it claims none of the missing stack.
- **014 — Custom Software Engineer (ATCI-5897006-S2076498-1):** 2.5/5; 7.5 years
  Java Full Stack. **Location contradiction:** ATS says Mumbai / Navi Mumbai
  (MDC5C), JD body says Bengaluru. Proceeding under your explicit override;
  confirm the actual work location on the form before you click Submit.
- **015 — Full Stack Engineer (ATCI-5803526-S2071503-1):** 3.0/5; exact Mumbai,
  but 7.5 years Java Full Stack and no Java service/Spring Boot evidence.
- **016 — AI_API Engineer, Associate Manager (R00329374):** 3.0/5; Mumbai option,
  but 6–8 years at Level 08 and no agentic-framework/orchestration evidence.
- **018 — Senior Software Engineer (R15386-1):** 2.8/5; 5+ years and NextJS gap.
  Liveness unconfirmed via public API — if the req is closed in your Workday
  session, stop and tell me rather than forcing a stale application.
- **019 — Software Engineer (R15387):** 3.6/5; closest Workday fit; 3+ years and
  NextJS/Kubernetes gaps remain. Liveness: active.

## Final step

After **you** click Submit in Workday, tell me the report number and I will set
the tracker to Applied and seed a follow-up. I will not click Submit for you.
