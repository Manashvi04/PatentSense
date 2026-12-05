# PatentSense: AI-Powered Patent Novelty and Similarity Analysis Platform

## Software Requirements Specification

**Document status:** Evidence-based draft (v1.0)  
**Date:** 27 October 2026  
**Institution:** Charotar University of Science & Technology (CHARUSAT), subject to confirmation  
**Institute:** Devang Patel Institute of Advance Technology and Research (DEPSTAR)  
**Project ID:** PRJ_IT_5_2026_28  
**Prepared by:** [STUDENT NAMES / IDs TO BE CONFIRMED]  
**Mentor / approver:** [TO BE PROVIDED]

## Document Control

| Version | Date | Change | Author / approval |
|---|---|---|---|
| 1.0 | 27 Oct 2026 | Initial SRS based on source inspection, project README, weekly report, and presentation; current implementation distinguished from proposed plan. | [TO BE PROVIDED] |

## Contents

1. Introduction  
2. Overall Description  
3. Functional Requirements  
4. Non-Functional Requirements  
5. External Interface Requirements  
6. Data Requirements and Data Dictionary  
7. Use Cases and Workflows  
8. System Architecture and Components  
9. Security, Authentication, Authorization, and Privacy  
10. AI and Patent-Similarity Requirements  
11. Dataset and Data-Provenance Requirements  
12. Error Handling and Recovery  
13. Acceptance Criteria  
14. Requirement Traceability  
15. Known Limitations  
16. Future Requirements  
17. References and Appendices

# 1. INTRODUCTION

## 1.1 Purpose

This SRS states testable system requirements for the PatentSense prototype, identifies which requirements are implemented in the repository, and separates them from requirements reported as planned or not verified. It is intended to support development, review, testing, and academic assessment. It does not claim compliance with an unprovided formal SRS standard or institutional SRS template.

## 1.2 Scope

PatentSense is intended to accept invention disclosure text or readable document uploads, compare the submission with locally stored reference records, and present a similarity-based report. It also provides account access, saved references, report history, and administrative views. It is an exploratory screening aid, not a legal opinion, patent-office search, or validated patentability assessment.

## 1.3 Intended Audience and Stakeholders

| Stakeholder | Interest / responsibility |
|---|---|
| Student development team | Build, maintain, test, and document the prototype. IDs recorded in weekly reports: 24DIT011, 24DIT006, 24DIT020, 24DIT062. Names require confirmation. |
| Project mentor | Review scope, progress, design, and submission; name/signature not supplied. |
| User / researcher / inventor | Submit text and review local candidate comparisons. |
| Administrator | Manage or inspect application users and aggregate metrics. |
| Department / institute | Academic requirements and approval; verify names, project ID, semester, and institutional wording. |
| Patent-data provider / rights holder | Source, licensing, attribution, update, and permitted use of records; current seed provenance unknown. |

## 1.4 Definitions and Abbreviations

| Term | Definition |
|---|---|
| API | Application Programming Interface. |
| Disclosure | User-provided invention title, abstract, claims, description, and metadata. |
| Embedding | Model-generated numeric representation of text. |
| FAISS | Library for dense-vector similarity search; present in one service copy. |
| JWT | JSON Web Token used as a signed bearer access token. |
| Novelty score | Current heuristic `100 âˆ’ similarity`, clamped to 0â€“100; not legal novelty probability. |
| Prior art | Earlier public technical disclosure potentially relevant to patent examination. |
| Similarity score | Model-derived text/vector comparison value; not retrieval accuracy. |
| TOTP | Time-based one-time password for optional second-factor authentication. |
| Top-K | First K candidate results in a ranked list. |

## 1.5 References and Evidence Basis

This SRS is grounded in inspected repository source, `PROJECT_DOCUMENTATION.md`, `PatentSense/server/README.md`, the available General Guidelines, weekly progress PDF, and presentation. The separate `PROJECT_DOCUMENTATION.docx` was not located. Source code takes precedence for implementation state. External technical references appear in Section 17.

# 2. OVERALL DESCRIPTION

## 2.1 Product Perspective

The repository is a browser/API/local-database prototype with a separately launched Python similarity service. Express calls Flask `POST /api/similarity` through `FLASK_URL`, default `http://localhost:5001`. The nested `PatentSense/ai_service/app.py` now defaults to port 5001 and was used successfully in runtime tests. The root-level `ai_service/app.py` is a different sibling implementation and is not used by the documented default startup path. Deployments that override `FLASK_URL` still need to verify which service is running.

## 2.2 Product Functions

- Registration, login, JWT access, optional TOTP, password reset, profile/preferences, and account operations.
- Typed disclosure submission and PDF/DOCX/TXT document upload/extraction.
- Local patent-library browse/search and selected-reference comparison.
- Similarity result, derived heuristic novelty score, closest reference, and top matches.
- Per-user report history, report details, favorites, and PDF report-output path.
- Save/unsave reference records and user/admin dashboards.
- Authenticated page-visit tracking and API request auditing for the admin activity view.

## 2.3 User Classes

1. **User/researcher:** uses registration/login, disclosure analysis, reference search, reports/history, saved items, and settings.
2. **Administrator:** accesses administrative dashboard and user-management routes. Admin APIs verify the current role from SQLite; the single-user bypass found during review was removed.

## 2.4 Operating Environment

| Component | Repository evidence |
|---|---|
| Browser UI | React 19, Vite 8, React Router 7, Tailwind CSS 3. |
| API | Node.js and Express 4; default port 5000. |
| Database | SQLite through `sqlite3`; local file under `PatentSense/server/db/`. |
| AI service | Python and Flask; dependencies include Sentence Transformers, scikit-learn, FAISS CPU, NumPy. Two app copies differ. |
| Upload processing | `pdf-parse`, Mammoth, and UTF-8 text handling in API. |
| Tests | Node built-in `node:test`; runtime tests use a disposable SQLite database, running API/AI services, and a temporary administrator account. |

No minimum hardware profile, production deployment target, or supported browser matrix is established.

## 2.5 Constraints, Assumptions, Dependencies

- Similarity processing depends on `FLASK_URL` being reachable and the model loading in the nested service.
- The nested service's default port matches the Express `.env.example` URL. The duplicate root service implements a different scoring pipeline and should not be assumed to match runtime behavior.
- The nested service concatenates title, abstract, and description, retrieves through a FAISS L2 index, then reports cosine similarity for returned candidates. The root sibling computes field-level cosine with 20/40/40 weights and contains fixed fallback values; it is not the service used in the runtime suite.
- When the nested model cannot load, its similarity route now returns HTTP 503 instead of fabricated scores.
- Uploads are in-memory and limited to configured size/text bounds; image-only scanned PDFs require OCR, which is absent.
- The local seed has ten records; their provenance, legality, and correctness are unknown.
- The current patent table contains no reference-claims field.
- Academic form must use the supplied college guidance; student and approval details remain placeholders until confirmed.

# 3. FUNCTIONAL REQUIREMENTS

Statuses: **Implemented** means the source path exists; it does not automatically mean the flow was runtime-tested here. **Partially Implemented** denotes a material configuration, authorization, or behavior gap. **Planned** denotes absent functionality or unverified target capability. **Not Verified** means the available evidence is insufficient.

| ID | Requirement | Status | Module / evidence | Test evidence |
|---|---|---|---|---|
| FR-001 | The system shall allow a visitor to register using required name, email, and password fields. | Implemented | `PatentSense/server/routes/auth.js` | Runtime registration in admin/activity and comparison flows passed. |
| FR-002 | The system shall authenticate valid credentials and issue a signed access token. | Implemented | Auth route; bcryptjs and JWT. | Login/profile runtime flow passed. |
| FR-003 | The system shall reject protected requests with a missing, invalid, expired, or incomplete 2FA token. | Implemented; partly validated | `authenticateToken` middleware. | Missing token and incomplete 2FA challenge rejection passed; expired-token matrix not run. |
| FR-004 | The system shall accept typed disclosure title, abstract, description, optional claims, domain, keywords, and optional selected reference. | Implemented | `POST /api/analysis/submit`. | Typed submission and selected-reference runtime flows passed. |
| FR-005 | The system shall accept PDF, DOCX, and TXT files under the configured 25 MB limit and extract readable text. | Implemented; partly validated | `POST /api/analysis/upload`, pdf-parse, Mammoth, UTF-8. | TXT upload/extraction passed; PDF and DOCX API cases not run. |
| FR-006 | The system shall reject unsupported, empty, or over-limit document submissions with an error response. | Implemented in source; not runtime-validated | Upload handler; 300,000 extracted-character limit. | Edge/error cases not run. |
| FR-007 | The system shall send the disclosure and local reference candidates to the configured similarity service. | Implemented; runtime-validated locally | Express analysis route and `FLASK_URL`; nested AI service used in isolated tests. | Live Sentence-BERT/FAISS integration passed; no quality benchmark. |
| FR-008 | The system shall choose the selected reference's returned score when selected, otherwise the highest returned score. | Implemented | `createAnalysis()` in `analysis.js`; selected-reference requests ask for all candidates. | Selected-reference runtime test passed, including a reference outside top five. |
| FR-009 | The system shall persist disclosure fields, scores, selected patent, and returned match data in SQLite. | Implemented | `analysis_history` table and insert. | Runtime submission/readback/deletion passed. |
| FR-010 | The system shall return a user's report history and report details. | Implemented | History route filters by authenticated `user_id`. | Runtime history/detail flow passed. |
| FR-011 | The system shall support local patent search by title, abstract, and identifier. | Implemented | `GET /api/analysis/patents` using parameterized SQL `LIKE`. | Authenticated library query/category filter passed in comparison flow. |
| FR-012 | The system shall allow users to save/list/remove patent references. | Implemented | `server/routes/savedPatents.js`, unique pair constraint. | Runtime save/list/remove test passed. |
| FR-013 | The system shall support optional TOTP and recovery-code verification. | Implemented | Auth routes and `utils/totp.js`. | RFC vector and 2FA lifecycle runtime tests passed. |
| FR-014 | The system shall provide administrator metrics and account operations. | Implemented; partly validated | Admin routes now enforce database role; admin page shows real values/logs and calls role-update API. | Admin/ordinary-user access and role change activity test passed; deletion not tested. |
| FR-015 | The system shall provide provenance-verified comprehensive patent records. | Planned / Not Verified | Seed script only; no source evidence. | Not Implemented. |
| FR-016 | The system shall OCR scanned/image-only documents. | Planned | No OCR module found. | Not Implemented. |
| FR-017 | The system shall export a report as PDF. | Implemented in client source | jsPDF/html2canvas dependency and utility. | Export not run here. |
| FR-018 | The system shall record authenticated page visits, logout events, and API method/path/status metadata for administrator review without storing request bodies or tokens. | Implemented | `PageActivityTracker`, `/api/activity/page-view`, `/api/activity/logout`, and Express audit middleware; activity data is shown on AdminDashboard. | Page attribution, logout, and admin visibility runtime test passed. This records navigation and API events, not keystrokes or every local-only click. |

# 4. NON-FUNCTIONAL REQUIREMENTS

| ID | Requirement | Status / evidence |
|---|---|---|
| NFR-001 | Passwords shall be hashed before persistence. | Implemented with bcryptjs. |
| NFR-002 | User-specific report and bookmark operations shall be scoped to the authenticated user. | Implemented in inspected queries; cross-user data-isolation tests remain needed. |
| NFR-003 | The service shall not represent model-unavailable fallback values as measured similarity. | Satisfied by nested service (HTTP 503); root sibling still has fixed fallback values. |
| NFR-004 | The system shall provide a defined response-time objective under a declared workload. | Not Verified; no target or load test. |
| NFR-005 | Production deployment shall protect secrets and use approved HTTPS/CORS, rate limits, logging, monitoring, and backups. | Planned / Not Verified. |
| NFR-006 | The client shall meet a named accessibility standard. | Not Verified. |
| NFR-007 | The system shall expose clear errors when the AI service is unavailable. | Nested service returns explicit HTTP 503; Express caller/error presentation needs end-to-end unavailable-service validation. |
| NFR-008 | The system shall define data retention, account deletion, and recovery behavior. | Account deletion and token paths exist; formal retention/backup policy Not Verified. |
| NFR-009 | Activity logging shall avoid credentials, request bodies, and query-string values and shall have a defined retention policy. | Request body, token, and query values are excluded; retention/rotation policy is not implemented. |

# 5. EXTERNAL INTERFACE REQUIREMENTS

## 5.1 User Interface

Current React routes/pages cover landing/authentication, dashboard, analysis submission, results, patent library/details/search, analysis history, saved patents, reports, settings/profile, and admin dashboard. User-facing copy should label similarity as a screening measure and state limitations. Screenshots and browser acceptance evidence are not included in this SRS.

## 5.2 Software and API Interfaces

| Interface | Format / endpoint | Purpose |
|---|---|---|
| Client â†’ Express | JSON over HTTP; bearer `Authorization` header | Authentication, analysis, reports, library, saved patents, admin. |
| Client â†’ upload API | Multipart form data to `/api/analysis/upload` | Document plus optional analysis fields. |
| Express â†’ Flask | JSON `POST {FLASK_URL}/api/similarity` | Query document and candidate array. |
| Express health | `GET /health` | API health response. |
| Flask service | `GET /health`, `POST /api/similarity` | Model status and similarity request path, depending on the copy. |
| Activity tracking | Authenticated `POST /api/activity/page-view` and `/api/activity/logout`; API request audit middleware | Page visits, logout, and API status/method/path are written to `activity_logs`; no request body or token is stored. |

API port defaults: Express 5000; Express `FLASK_URL` 5001; nested Python service `PORT` 5001. The root sibling AI copy still defaults to port 8000.

## 5.3 Database Interface

SQLite accessed via `sqlite3`; schema is created and migrated at API startup. SQL route examples use parameterized values. Enforcement configuration for all declared SQLite foreign keys was not verified in the reviewed excerpts.

# 6. DATA REQUIREMENTS AND DATA DICTIONARY

| Entity | Principal attributes | Requirements / provenance |
|---|---|---|
| User | id, email, password hash, full name, role, preferences, TOTP fields, created time | Email unique; never store raw password. |
| Patent reference | id, patent number, title, abstract, description, inventors, assignee, filing date, category | Current schema lacks source URL, license, retrieval time, and claims. Seed provenance is unknown. |
| Analysis history | user ID, disclosure fields, claims, domain, keywords, novelty/similarity scores, closest reference, raw result JSON, favorite, timestamp | User-owned history; scores must be interpreted as model output. |
| Saved reference | user ID, patent ID, saved time | Unique pair per user/reference. |
| Activity log | level, message, user ID, timestamp | Avoid sensitive credential/token contents in logs. |
| Password reset token | user ID, token hash, expiry | One-time, hashed token. |
| 2FA recovery code | user ID, code hash | One-time hashed code. |

**DATA-001:** Each future reference record shall store verifiable source and identifier, retrieval date, applicable license/terms, and any transformation history. **Status: Planned.**  
**DATA-002:** Records shall be explicitly typed as verified-source, synthetic/sample, or mixed. **Status: Not Verified / absent in current schema.**  
**DATA-003:** Reports shall disclose when reference claims are unavailable and shall not imply claim-to-claim analysis. **Status: Partially implemented** (report note exists).  
**DATA-004:** The system shall document corpus size, update schedule, selection criteria, and exclusions. **Status: Not Verified.**

# 7. USE CASES AND WORKFLOWS

## UC-01: Register and Sign In

**Actor:** Visitor/user. **Precondition:** User is not authenticated. **Flow:** submit required fields; server validates and checks duplicate email; password is hashed; account is stored; login issues a signed token or 2FA challenge if enabled. **Postcondition:** authenticated session or validation/authentication error. **Status:** implemented; registration/login runtime checks passed.

## UC-02: Analyze Typed Disclosure

**Actor:** Authenticated user. **Precondition:** Valid bearer token; title, abstract, and description present. **Flow:** client sends text and optional claims/domain/keywords/reference ID; Express reads local candidates; calls configured Flask service; requests all candidates when a specific reference is selected; selects reference/score; stores report and returns results. **Exceptions:** invalid fields, missing reference, service error, empty result. **Status:** implemented; runtime-tested against the nested service and cached model.

## UC-03: Upload Document

**Actor:** Authenticated user. **Precondition:** PDF, DOCX, or TXT file selected. **Flow:** memory upload; file-size/type checks; text extraction; extracted-text/empty checks; section extraction where headings match; submit to same analysis flow. **Exceptions:** unsupported format, >25 MB, >300,000 extracted characters, no readable text, parser or service failure. **Status:** implemented; TXT runtime path passed; PDF/DOCX and error cases remain untested.

## UC-04: Browse and Save Reference

**Actor:** Authenticated user. **Flow:** search local library, inspect record, save/remove bookmark. **Postcondition:** user-scoped saved record. **Status:** implemented; library query and save/list/remove runtime checks passed.

## UC-05: Review History and Report

**Actor:** Authenticated user. **Flow:** list own reports, view details, favorite or delete. **Postcondition:** only owner-scoped data returned/changed. **Status:** list/detail/delete paths tested; cross-user ownership isolation remains to be tested.

## UC-06: Administer Users

**Actor:** Administrator. **Flow:** authenticate, pass database-backed role check, view activity/users, and update user roles. **Status:** role guard and activity visibility tested; admin deletion and broader role matrix remain untested.

# 8. SYSTEM ARCHITECTURE AND COMPONENT RESPONSIBILITIES

See the editable diagram `architecture.mmd` and diagrams embedded in the report. Current tested data flow is client â†’ Express â†’ SQLite candidate lookup â†’ nested Flask service â†’ SQLite report insert â†’ client. The nested service uses concatenated text, FAISS L2 candidate retrieval, and cosine scores. A differing root sibling uses weighted fields and contains a fixed fallback; it is not the tested default path.

# 9. SECURITY, AUTHENTICATION, AUTHORIZATION, AND PRIVACY

| ID | Requirement | Status |
|---|---|---|
| SEC-001 | Passwords shall be stored using bcrypt hashing rather than plaintext. | Implemented. |
| SEC-002 | Protected endpoints shall require valid bearer authentication. | Implemented in middleware. |
| SEC-003 | User report/bookmark access shall be limited to authenticated user ID. | Implemented in inspected queries. |
| SEC-004 | Password reset tokens and 2FA recovery codes shall be stored hashed and used once. | Implemented in source. |
| SEC-005 | TOTP secrets shall be encrypted at rest and only enabled after verification. | Encryption/verification code exists; runtime behavior not verified here. |
| SEC-006 | Production deployments shall not start without a configured JWT secret. | Implemented production startup guard; development/test modes still have a warning-logged fallback. Production secret rotation and deployment practice need validation. |
| SEC-007 | Production admin access shall not rely on a single-user bypass. | Implemented; bypass removed and role checks tested. |
| SEC-008 | Logs shall not contain passwords, access tokens, reset secrets, or raw recovery codes. | API audit logs store method/path/status only; full logger/privacy review remains outstanding. |
| SEC-009 | Privacy, retention, deletion, transport security, and backup policies shall be documented. | Not Verified. |

Client localStorage holds token/user payload per project documentation; production threat and session-storage review is outstanding. Production deployment should configure HTTPS, safe CORS, SMTP, secret management, rate limiting, monitoring, and backups. This is a requirement recommendation, not a claim of present compliance.

# 10. AI AND PATENT-SIMILARITY REQUIREMENTS

| ID | Requirement | Status / current evidence |
|---|---|---|
| AI-001 | The configured model service shall report its model name and load state. | Implemented and observed through `/health` with `all-MiniLM-L6-v2` loaded. |
| AI-002 | The deployed pipeline shall report the actual embedding dimension from the loaded model. | The local model measured 384 dimensions; runtime deployment should still verify its loaded artifact. |
| AI-003 | The deployed pipeline shall document which fields are embedded and how combined. | Nested tested pipeline concatenates title, abstract, and description; root sibling differs. |
| AI-004 | The deployed pipeline shall document similarity and candidate retrieval metrics. | Pipeline implemented; no independent ranking-quality evaluation. |
| AI-005 | Model-unavailable operation shall return an explicit error/unavailable state, never simulated scores. | Satisfied by nested service; root sibling retains simulation fallback behavior. |
| AI-006 | Similarity and novelty outputs shall be labeled as non-legal screening information. | Partially implemented in report language; UI text requires review. |
| AI-007 | No accuracy claim shall be made without a reproducible, labeled evaluation. | Requirement; no valid evaluation currently exists. |
| AI-008 | Explicit selected references shall receive a score even when outside a top-K retrieval subset. | Implemented in Express/ nested AI request using `includeAll`; selected-reference runtime test passed. |

### Current Pipeline Differences

| Property | `PatentSense/ai_service/app.py` (tested/default path) | `ai_service/app.py` (root sibling) |
|---|---|---|
| Retrieval | FAISS `IndexFlatL2`; top five by default, all candidates when `includeAll` is requested. Cosine is computed for returned candidates. | Scores each candidate directly without FAISS. |
| Text representation | Concatenated title, abstract, and description. | Separate title, abstract, and description embeddings. |
| Aggregation | One concatenated-text cosine score; per-field score keys are zero. | Cosine weights 20%, 40%, 40%. |
| Model failure | Explicit HTTP 503; no simulated score. | Fixed similarity values (22/18/14/17), which must not be treated as measurements. |
| Startup/configuration | Flask imports fixed; defaults to port 5001 to match Express `FLASK_URL`. | Defaults to port 8000 and differs from the configured default. |
| Runtime selection | Used by the isolated runtime suite. | Not used by the suite; deployment code could still run it if configured explicitly. |

Similarity score is not accuracy. Retrieval accuracy requires a relevance-labeled evaluation and defined metric. A novelty index produced as `100 âˆ’ similarity` is a transformation of that score; it is not an empirically calibrated probability of novelty or patentability. Patent decisions depend on legal standards and expert review.

### Evaluation Requirement / Plan

Before making retrieval-quality claims, define a dataset with licensed/verifiable provenance; independently authored query set and assessor-reviewed relevance labels; fixed corpus snapshot and configuration; baseline keyword search; Precision@K, Recall@K, and suitable ranking measures such as MAP/MRR or NDCG; repeatability and error analysis. Do not set an arbitrary accuracy threshold before stakeholders approve the protocol. A synthetic smoke test was run for code-path verification only; no valid benchmark result is currently available.

The standalone evaluator's weighted SBERT mode uses 20/40/40 title/abstract/description field scores. It is a separate evaluation implementation and does not describe the tested nested application service, which embeds concatenated fields and uses FAISS retrieval.

# 11. DATASET AND DATA-PROVENANCE REQUIREMENTS

The SQLite seed script defines ten records across five categoriesâ€”Artificial Intelligence, Biotechnology & Healthcare, Green Energy & CleanTech, Internet of Things (IoT), and Robotics & Automation. This category grouping is visible in seed code; no selection procedure, sampling method, inclusion/exclusion criteria, source, or license was documented. The current evidence does not establish that patent numbers, inventors, assignees, dates, or technical text correspond to authentic public patents. Treat them as **unverified local seed data**, not confirmed real patent records. Reference claims are absent in the schema, so submitted claims may be compared only against available title/abstract/description text.

# 12. ERROR HANDLING AND RECOVERY

Current source handles required field checks, invalid selected reference, unsupported upload type, size limits, empty/unreadable extracted text, extraction failures, similarity service exceptions, and missing results. The nested service returns HTTP 503 when its model is unavailable; the root sibling still returns fixed fallback values. Runtime retry, queue, recovery, backup restoration, monitoring, and availability objectives are not established. Most upload error paths were not run in this task.

**ERR-001:** Invalid fields/files shall return actionable client errors without persistence. **Implemented in source; most error cases not runtime-verified.**  
**ERR-002:** AI-service/model unavailability shall be distinguishable from a valid low score. **Nested service returns HTTP 503; end-to-end UI handling needs a focused failure test.**  
**ERR-003:** Database/API failure shall not be presented as successful analysis. **Partially implemented via catch paths; runtime unverified.**  
**ERR-004:** Recovery and backup restoration shall be documented and tested before production. **Planned.**

# 13. ACCEPTANCE CRITERIA

Prototype acceptance should be demonstrated through controlled tests showing:

1. Required registration fields are validated and valid account flows work.
2. Protected routes reject missing/invalid tokens; owner scoping is verified across two users.
3. Typed disclosures validate and persist; returned history/report corresponds to stored inputs.
4. PDF, DOCX, and TXT extraction behavior is tested, including unsupported, oversized, empty, and malformed files; scanned PDFs are clearly unsupported until OCR exists.
5. A selected library reference is used consistently, with a returned score available for that ID.
6. AI model/service failures are shown as failures, not similarity scores.
7. Local library search and save/remove behavior are verified.
8. Any quality claim is supported by an approved labeled benchmark and reproducible baseline comparison.

These are acceptance criteria. Selected flows passed in the isolated eight-test runtime suite; PDF/DOCX edge cases, cross-user isolation, and independent retrieval evaluation remain incomplete.

# 14. REQUIREMENT TRACEABILITY

| Requirement(s) | Module / evidence | Existing test | Executed status |
|---|---|---|---|
| FR-001â€“003 | `PatentSense/server/routes/auth.js` | `auth-flow.test.cjs` | **Passed**; invalid/expired-token matrix remains incomplete. |
| SEC-001, SEC-004â€“006 | `routes/auth.js`, `utils/totp.js` | `security-flow.test.cjs` | **Passed** for login, TOTP, and one-time recovery-code behavior; production secret setup still required. |
| FR-004, FR-007â€“010 | `routes/analysis.js`, `db/database.js` | `analysis-flow.test.cjs`, `patent-comparison-flow.test.cjs` | **Passed** for typed input, live AI call, selected reference, persistence/readback/delete. |
| FR-005 | Upload handler in `analysis.js` | `upload-flow.test.cjs`, `patent-comparison-flow.test.cjs` | **Passed for TXT only**; PDF/DOCX not run. |
| FR-006, ERR-001 | Upload handler in `analysis.js` | No comprehensive negative-case suite | Not Run for malformed, unsupported, empty, or over-limit cases. |
| FR-011 | `GET /api/analysis/patents` | `patent-comparison-flow.test.cjs` | **Passed** for authenticated, category-filtered library query. |
| FR-012 | `routes/savedPatents.js` | `saved-patent-flow.test.cjs` | **Passed** save/list/remove flow. |
| FR-014, SEC-007, audit activity | `routes/admin.js`, `routes/activity.js`, API audit middleware | `activity-admin-flow.test.cjs` | **Passed** role rejection/change, page-view attribution, and admin activity view. |
| FR-018, NFR-009 | `App.jsx`, `utils/api.js`, `routes/activity.js`, Express audit middleware | `activity-admin-flow.test.cjs` | **Passed** page-view/logout attribution and admin visibility; retention and browser-only events remain outside coverage. |
| AI-001â€“008, DATA-001â€“004 | Nested `ai_service/app.py`, root sibling, `db/seed.js`, evaluator | Runtime similarity tests; synthetic evaluation CSVs | **Passed service flow and selected reference**; no independent relevance labels or dataset provenance. Local model dimension observed as 384. |
| Extraction / lexical comparison | `utils/patentComparison.js` | `tests/unit/patent-comparison.test.cjs` | **Passed 2/2.** |

# 15. KNOWN LIMITATIONS

- No college-approved SRS template or separate PROJECT_DOCUMENTATION.docx was available.
- The root-level AI service remains a non-equivalent duplicate; deployment scripts that override the default URL still require review.
- Two AI implementations have materially different scoring and fallback behavior.
- Fixed fallback scores can be mistaken for measurements.
- Ten seed records have unverified provenance and there are no reference claims.
- No independent labeled benchmark or relevance judgments. Synthetic smoke-test metrics exist but are not an accuracy/performance measurement.
- No OCR for scanned PDFs; section parsing depends on recognizable headings.
- Novelty index is heuristic and not a legal patentability result.
- Production security, authorization, accessibility, performance, reliability, and recovery require further validation.

# 16. FUTURE REQUIREMENTS

- Consolidate to a single documented similarity service and align service URL/port configuration.
- Add runtime checks and explicit service/model-unavailable responses.
- Verify model identity and embedding dimension in the deployed environment.
- Replace or augment seed records with licensed, provenance-verified data and source claims where permitted.
- Add OCR if scanned document support is approved.
- Build benchmark and baseline evaluation; document retrieval limitations.
- Harden production authentication, admin authorization, secrets, HTTPS/CORS, rate limits, logging, privacy, and backup/recovery.
- Extend the passing runtime suite with PDF/DOCX error cases, cross-user isolation, password-reset delivery, and browser acceptance tests.

# 17. REFERENCES AND APPENDICES

## References

References are alphabetized by author/organization and numbered in IEEE style, with a brief informative description as required by the available report guidelines.

[1] European Patent Office. â€œEspacenet patent search.â€ European Patent Office. https://www.epo.org/en/searching-for-patents/technical/espacenet (accessed Nov. 3, 2026). Official EPO search-service information, cited as a relevant existing patent-search resource.

[2] Google. â€œGoogle Patents.â€ Google Patents. https://patents.google.com/ (accessed Nov. 3, 2026). Public patent search interface cited for prior-art discovery context; no integration or comparative performance claim is made.

[3] Hugging Face. â€œsentence-transformers/all-MiniLM-L6-v2.â€ Hugging Face Model Hub. https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2 (accessed Nov. 3, 2026). Model card documents model characteristics; runtime embedding dimension was not inspected.

[4] J. Johnson, M. Douze, and H. JÃ©gou, â€œBillion-scale similarity search with GPUs,â€ *IEEE Transactions on Big Data*, vol. 7, no. 3, pp. 535â€“547, 2021, doi: 10.1109/TBDATA.2019.2921572. Research on vector similarity search associated with FAISS.

[5] PatentSense project repository. â€œPROJECT_DOCUMENTATION.md,â€ last updated Oct. 17, 2026. Local secondary system description, checked against source for implementation claims.

[6] N. Reimers and I. Gurevych, â€œSentence-BERT: Sentence Embeddings using Siamese BERT-Networks,â€ in *Proc. EMNLP-IJCNLP*, 2019, pp. 3982â€“3992, doi: 10.18653/v1/D19-1410. Research paper relevant to sentence embeddings for semantic similarity and retrieval.

[7] The Lens. â€œAbout The Lens.â€ Lens.org. https://about.lens.org/ (accessed Nov. 3, 2026). Platform description for patent and scholarly discovery.

## Appendix A. Weekly Evidence

The weekly PDF covers 12 reporting periods, 13 July through 11 October 2026. Each period is summarized in the final report appendix with reported activities separate from next-period plans. These records describe team-reported progress and are not independent proof that the present repository implements the proposed stack.

## Appendix B. Diagram Source

`project-documentation/architecture.mmd` contains the editable system architecture diagram. Additional workflow, use-case, sequence, and ER Mermaid diagrams appear in the final report.

## Appendix C. Document Provenance

Available: General Guidelines.docx, PRJ_IT_5_2026_28.pdf, PatentSense_Presentation.pptx, repository `PROJECT_DOCUMENTATION.md`, server README, manifests, source, schema, seed data, and tests. Not located: `PROJECT_DOCUMENTATION.docx`, `evaluate_retrieval.py`, and labeled evaluation CSV files. Names, signatures, mentor, academic year, deployment-time AI service selection, dataset provenance, and quantitative evaluation remain to be supplied or verified.


