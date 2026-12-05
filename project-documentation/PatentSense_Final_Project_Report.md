# PatentSense: AI-Powered Patent Novelty and Similarity Analysis Platform

## Final Project Report

**Institution:** Charotar University of Science & Technology (CHARUSAT)  
**Institute:** Devang Patel Institute of Advance Technology and Research (DEPSTAR)  
**Department:** Department of Computer Science & Engineering  
**Project ID:** PRJ_IT_5_2026_28  
**Semester:** 5 (as recorded in the weekly reports; the guidelines title describes a 3rd Semester Reportâ€”confirm the correct semester before submission)  
**Academic year:** [TO BE PROVIDED]  
**Students:** 24DIT011, 24DIT006, 24DIT020, 24DIT062 (names: [TO BE PROVIDED])  
**Mentor:** [TO BE PROVIDED]

> **Draft status:** This report follows the sequence and page setup in the available General Guidelines.docx. Names, signatures, academic year, and approval are intentionally left for the candidates and institute. The separate `PROJECT_DOCUMENTATION.docx` requested in the prompt was not found; repository `PROJECT_DOCUMENTATION.md` was used as secondary context. All implementation status is based on inspected code, not on progress-report claims alone.

## Candidate Certificate

**Four individual templates; institutional review and signatures are required.**

### Certificate for Student ID 24DIT011

This is to certify, subject to verification by the institution, that the project report entitled **â€œPatentSense: AI-Powered Patent Novelty and Similarity Analysis Platformâ€** is submitted by [STUDENT NAME, ENROLMENT NUMBER 24DIT011] in partial fulfilment of the applicable project requirements under the guidance of [MENTOR NAME AND DESIGNATION]. This certificate is not signed or approved in this generated draft.

Place: [TO BE PROVIDED]  Date: [TO BE PROVIDED]  
Candidate: ____________________  Mentor: ____________________  Head / authorized signatory: ____________________

### Certificate for Student ID 24DIT006

This is to certify, subject to verification by the institution, that the project report entitled **â€œPatentSense: AI-Powered Patent Novelty and Similarity Analysis Platformâ€** is submitted by [STUDENT NAME, ENROLMENT NUMBER 24DIT006] in partial fulfilment of the applicable project requirements under the guidance of [MENTOR NAME AND DESIGNATION]. This certificate is not signed or approved in this generated draft.

Place: [TO BE PROVIDED]  Date: [TO BE PROVIDED]  
Candidate: ____________________  Mentor: ____________________  Head / authorized signatory: ____________________

### Certificate for Student ID 24DIT020

This is to certify, subject to verification by the institution, that the project report entitled **â€œPatentSense: AI-Powered Patent Novelty and Similarity Analysis Platformâ€** is submitted by [STUDENT NAME, ENROLMENT NUMBER 24DIT020] in partial fulfilment of the applicable project requirements under the guidance of [MENTOR NAME AND DESIGNATION]. This certificate is not signed or approved in this generated draft.

Place: [TO BE PROVIDED]  Date: [TO BE PROVIDED]  
Candidate: ____________________  Mentor: ____________________  Head / authorized signatory: ____________________

### Certificate for Student ID 24DIT062

This is to certify, subject to verification by the institution, that the project report entitled **â€œPatentSense: AI-Powered Patent Novelty and Similarity Analysis Platformâ€** is submitted by [STUDENT NAME, ENROLMENT NUMBER 24DIT062] in partial fulfilment of the applicable project requirements under the guidance of [MENTOR NAME AND DESIGNATION]. This certificate is not signed or approved in this generated draft.

Place: [TO BE PROVIDED]  Date: [TO BE PROVIDED]  
Candidate: ____________________  Mentor: ____________________  Head / authorized signatory: ____________________

## Candidateâ€™s Declaration

**Template for each candidate to review and sign.**

I, [STUDENT NAME], enrolment number [ENROLMENT NUMBER], declare that I have reviewed this report, that its description of project work is accurate to the best of my knowledge, and that sources used are acknowledged. This text is a draft declaration only; it has not been signed or attested.

Place: [TO BE PROVIDED]  Date: [TO BE PROVIDED]  Signature: ____________________

## Table of Contents

Update page numbers after final editing and pagination in the required word processor. The exact sequence below follows General Guidelines.docx.

1. Abstract  
2. Introduction  
3. Literature Review  
4. System Analysis  
5. Technology Stack  
6. System Design  
7. Testing  
8. Results  
9. Challenges Faced  
10. Conclusion and Future Scope  
11. References  
12. Appendices

## Abstract

PatentSense is a prototype web application intended to help users compare an invention disclosure with a local reference library and review similarity results. Weekly reports describe a planned Next.js, Tailwind CSS, FastAPI, Supabase PostgreSQL, Sentence-BERT, and FAISS stack. The current repository uses a React/Vite client, Node.js/Express API, SQLite database, and Python/Flask similarity service. Express defaults to `http://localhost:5001`; the nested `PatentSense/ai_service/app.py` now uses that port by default and was exercised in local tests. It concatenates disclosure fields, retrieves with FAISS, and computes cosine scores. A root-level sibling implements separate field-weighted scoring and retains a simulation fallback. Eight runtime tests and two unit tests passed, but retrieval quality remains unvalidated because no independent query/relevance dataset exists. The ten seeded records have unverified provenance, and the novelty indicator is not a legal patentability probability.

The code includes authentication, typed disclosure submission, PDF/DOCX/TXT text extraction, SQLite persistence, report history, saved references, activity auditing, and administrative routes. The seed script contains ten patent-like records whose provenance is not established. Two focused text parsing/comparison unit tests and eight runtime tests passed. No independent labeled retrieval benchmark was run. Similarity scores are not retrieval accuracy, and the derived novelty score is not a legal conclusion or patentability probability. The prototype may support exploratory screening, subject to its small unverified dataset and lack of quantitative retrieval validation.

# 1. INTRODUCTION

## 1.1 Background

Patents disclose technical inventions and can provide a structured record of technical approaches, including title, abstract, description, claims, inventors, assignees, and dates. Prior-art searching seeks earlier disclosures relevant to evaluating an invention. Patent search is difficult because the same concept may be described using different terms, and because patent language, claim structure, publication history, and legal status require careful interpretation.

Patent search services offer keyword, fielded, classification, family, and other search features. Semantic retrieval can supplement keyword search by comparing text representations, but a similarity score only indicates a modelâ€™s textual resemblance signal. It does not establish legal novelty, inventive step, validity, or infringement.

## 1.2 Problem Statement

Inventors and researchers may find it difficult to identify related technical disclosures through exact keyword matching alone. The project investigates a web workflow that accepts invention text, searches a local reference set using semantic similarity, and presents candidate records for review. The current repository does not establish broad patent coverage, source provenance for seed records, or search quality on a labeled benchmark. The system is therefore a prototype for preliminary exploration rather than a comprehensive prior-art search tool.

## 1.3 Motivation

The weekly reports (13 Julyâ€“11 October 2026) record the teamâ€™s progression from patent-domain study and problem framing to proposed architecture, authentication, a patent dataset/search module, semantic embeddings, FAISS retrieval, a results dashboard, and integration. Source inspection shows the delivered implementation evolved from the proposed stack. Documenting that difference prevents planned technologies or activities from being mistaken for current implementation.

## 1.4 Objectives

- Accept invention disclosure text and supported text-based document uploads.
- Compare submitted text with locally stored reference records through the configured similarity service.
- Store analysis results so a user can revisit reports and history.
- Provide account, reference-library, saved-reference, and administrative workflows.
- Clearly communicate that similarity and heuristic novelty outputs are informational, not legal determinations.
- Identify the remaining work required to validate data provenance, service configuration, security, and retrieval quality.

## 1.5 Scope and Intended Users

The source-backed scope includes a React user interface, Express API, local SQLite database, document text extraction, Python/Flask similarity integration, analysis history, saved patents, and admin views. Intended users are researchers/inventors conducting preliminary exploration and administrators managing application records.

Not demonstrated as complete: a verified comprehensive patent corpus; live connection to Google Patents, Espacenet, WIPO, or The Lens; OCR for scanned PDFs; claim-scope legal analysis; deployment readiness; and quantitative search-quality validation.

## 1.6 Project Contributions

The repository brings together user workflows, API-backed account and analysis functions, local persistence, text extraction for common document formats, candidate similarity processing, and report/history views. The main documentation contribution here is an evidence-based distinction between the proposal and the application currently present in source.

## 1.7 Report Organization

Chapter 2 reviews existing search resources and semantic retrieval. Chapter 3 analyzes the current system, requirements, feasibility, and limitations. Chapter 4 documents the verified technologies and unresolved service duplication. Chapter 5 describes the implementation architecture and data/workflows. Chapters 6â€“8 present executed testing, verified results, and repository-grounded challenges. Chapter 9 summarizes conclusions and future work, followed by references and appendices.

# 2. LITERATURE REVIEW

## 2.1 Patent Search Resources

Google Patents, Espacenet, and The Lens are established discovery resources with different collections, interfaces, and search capabilities [1], [2], [7]. They help users locate patent documents and related metadata. Their existence is relevant context; no direct comparative evaluation against PatentSense was performed. Coverage, query behavior, family data, and legal-event information should be checked at the authoritative service for any real search.

## 2.2 Keyword-Based Retrieval

Keyword and fielded search is understandable and often precise when the searcher knows the terminology, identifiers, or classification terms. It can miss related disclosures expressed with synonyms or different technical vocabulary. This limitation motivates semantic retrieval as a complement, not a replacement. Weekly report 7 records keyword search as a baseline in the proposed development, but the current repositoryâ€™s patent-library route searches title, abstract, and patent number with SQL `LIKE`; it does not implement the proposed Supabase/PostgreSQL full-text path.

## 2.3 Sentence Embeddings and Sentence-BERT

Sentence-BERT uses siamese/bi-encoder architectures to create sentence representations suitable for semantic similarity and retrieval [6]. In the nested Flask service, code names `all-MiniLM-L6-v2` and uses its embeddings when model initialization succeeds. The project does not runtime-verify the loaded modelâ€™s vector dimension. The model card documents an embedding size of 384; this external specification is not a measurement of the deployed instance [3].

## 2.4 Cosine Similarity and FAISS

Cosine similarity compares the orientation of two vectors. It returns a comparison value; it does not indicate retrieval accuracy or whether a patent search is complete. FAISS provides vector-indexing and similarity-search tools [4]. The tested nested `PatentSense/ai_service/app.py` builds an `IndexFlatL2` over concatenated title, abstract, and description embeddings, retrieves five candidates by default, and calculates cosine similarity for those results. When Express receives an explicit reference ID it requests all candidates, ensuring that the selected record is scored. The root-level `ai_service/app.py` is a different service: it computes separate title, abstract, and description scores weighted 20/40/40 and returns hard-coded values if the model is unavailable. The nested service is aligned with the configured default port and passed live integration tests; the root sibling should be treated as a duplicate implementation.

## 2.5 Relationship to PatentSense

PatentSense is a small prototype that combines local search and similarity workflows. The available evidence does not show a comparative study, retrieval benchmark, or advantage over the established portals. Future evaluation should use a licensed, provenance-documented corpus and relevance judgments, then compare semantic retrieval with a reproducible keyword baseline.

# 3. SYSTEM ANALYSIS

## 3.1 Existing System

The active browser client is `PatentSense/client/`, launched by `PatentSense/package.json`; a second root `client/` copy exists but is not selected by that script. The Express server is `PatentSense/server/`, with SQLite storage and seed data. Express calls `FLASK_URL`, defaulting to `http://localhost:5001`. The nested AI service `PatentSense/ai_service/app.py` now defaults to port 5001, while the root sibling `ai_service/app.py` defaults to port 8000 and implements a different pipeline. The nested service was loaded and exercised in the runtime suite.

## 3.2 Proposed System

The weekly reports propose Next.js, Tailwind CSS, FastAPI, Python, Supabase PostgreSQL, Sentence-BERT, and FAISS. Several of these were reported as completed in weekly entries. Actual source evidence supersedes those claims for present implementation status: the active repository includes React/Vite rather than Next.js, Express rather than FastAPI, SQLite rather than Supabase PostgreSQL, and conflicting FAISS/non-FAISS Flask service copies.

## 3.3 Functional Requirements and Status

| ID | Requirement | Status | Evidence / qualification |
|---|---|---|---|
| FR-001 | The system shall allow users to register with required account fields. | Implemented | Auth registration exercised by runtime tests. |
| FR-002 | The system shall authenticate a user and issue a signed access token. | Implemented | Login/profile runtime flow passed. |
| FR-003 | The system shall reject protected API requests without a valid token. | Implemented; partly validated | Missing-token and incomplete-2FA rejection passed; broader expired-token matrix remains. |
| FR-004 | The system shall accept typed disclosure title, abstract, description, claims, and metadata for analysis. | Implemented | Typed analysis and selected-reference flows passed against live local services. |
| FR-005 | The system shall accept PDF, DOCX, or TXT files and extract readable text within configured limits. | Implemented; partly validated | TXT upload passed; PDF/DOCX runtime cases and OCR are not present. |
| FR-006 | The system shall compare an input with the local patent candidates through the configured similarity endpoint. | Implemented; runtime-validated locally | Nested Flask service and cached model completed API analysis; ranking quality remains unvalidated. |
| FR-007 | The system shall store the submitted analysis and returned scores in SQLite. | Implemented | Submission persistence/readback/deletion passed in the disposable test database. |
| FR-008 | The system shall provide user-scoped analysis history and report details. | Implemented | History/report runtime path passed; cross-user isolation testing remains. |
| FR-009 | The system shall support local patent-library search. | Implemented | Authenticated category-filtered library query passed. |
| FR-010 | The system shall let a user save or remove a reference record. | Implemented | Save/list/remove runtime test passed. |
| FR-011 | The system shall provide administrator views/operations with role checks. | Implemented; partly validated | Single-user authorization bypass removed; admin access/activity/role update test passed. |
| FR-012 | The system shall use a comprehensive, provenance-verified patent dataset. | Planned / Not Verified | Ten local seed records; origin and accuracy are not established. |
| FR-013 | The system shall extract text from scanned/image-only PDFs using OCR. | Planned | No OCR implementation found. |
| FR-014 | The system shall provide report export as PDF. | Implemented in client code | PDF utility/UI exists; not executed in this task. |
| FR-015 | The system shall record authenticated page visits, logout events, and API request metadata for administrator review without logging request bodies or tokens. | Implemented | Activity routes and Express audit middleware; runtime admin-visibility test passed. |

## 3.4 Non-Functional Requirements

| ID | Requirement / quality concern | Status |
|---|---|---|
| NFR-001 | Passwords are hashed before database persistence. | Implemented with bcryptjs in source. |
| NFR-002 | User-owned report and bookmark operations are scoped to authenticated identity. | Implemented in inspected route queries; cross-user isolation test remains. |
| NFR-003 | The application meets a specified response-time objective at a stated workload. | Not Verified; no target/load test. |
| NFR-004 | Production secrets, HTTPS, restricted CORS, rate limits, monitoring, and backup/recovery are configured. | Planned / Not Verified. |
| NFR-005 | User interface meets an identified accessibility standard. | Not Verified. |
| NFR-006 | AI-service failure produces an explicit unavailable/error state rather than fabricated scores. | Nested service returns HTTP 503 if model loading fails; root sibling still has hard-coded fallback scores. |

## 3.5 User Roles and Use Cases

- **User/researcher:** registers, authenticates, submits a disclosure, reviews results/history, searches the local library, and saves references.
- **Administrator:** accesses admin dashboard and user-management routes. The first registered user is assigned admin in code; changing that bootstrap policy is recommended before public deployment.

Principal use cases: (UC-01) Register/sign in; (UC-02) submit typed disclosure; (UC-03) upload and analyze a readable document; (UC-04) browse/search local reference library; (UC-05) inspect prior reports; (UC-06) bookmark a patent; (UC-07) administer accounts.

## 3.6 Feasibility, Assumptions, and Constraints

The application is technically feasible as a local demonstration using Node.js, a browser, SQLite, and an installed Python service/model environment. Production feasibility depends on consolidating service selection, validating data provenance, defining access/security operations, and evaluating retrieval. Assumptions include an available Flask endpoint and readable input documents. Exact minimum hardware requirements are unspecified. The prototype has no demonstrated access to an authoritative external patent API or dataset.

# 4. TECHNOLOGY STACK

| Layer | Verified implementation | Purpose / status |
|---|---|---|
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 3, Lucide icons | Active UI is `PatentSense/client/`; root `client/` is a duplicate copy. |
| Backend API | Node.js, Express 4, Axios | Routes in `PatentSense/server/`; default API port 5000. |
| Database | SQLite via `sqlite3` | `PatentSense/server/db/database.js`; startup schema/migrations and local seed process. |
| Authentication | bcryptjs, JWT, optional TOTP utilities, crypto, Nodemailer | Implemented in source; production configuration/security still needs review. |
| Document processing | `pdf-parse`, Mammoth, UTF-8 TXT decoding | Upload route; memory storage; no OCR. |
| AI service copy A (tested default path) | Flask, Sentence Transformers, NumPy, FAISS (`PatentSense/ai_service/app.py`) | Concatenates title/abstract/description, uses `IndexFlatL2`; returns top five by default or all candidates for an explicit reference; cosine computed for returned candidates. Model failure returns HTTP 503. |
| AI service copy B (root sibling) | Flask, Sentence Transformers, NumPy (`ai_service/app.py`) | Encodes fields separately and uses 20/40/40 weighted cosine; model-unavailable path returns fixed simulation values. Not used in runtime tests. |
| Frontend PDF output | jsPDF / html2canvas in client dependencies | Export path is present; not verified in this run. |
| Tests | Node.js built-in test runner | Two unit tests and eight runtime tests passed; client production build passed. |

**Service selection finding:** Express calls `process.env.FLASK_URL || 'http://localhost:5001'`. The nested service is now configured for port 5001 and was the service used for successful runtime analysis tests. The root sibling remains non-equivalent and defaults to port 8000; deployments that override `FLASK_URL` must confirm the target explicitly.

# 5. SYSTEM DESIGN

## 5.1 Architecture

The editable Mermaid diagram is maintained in `architecture.mmd`. It depicts the nested Flask service used in runtime validation and notes the differing root-level sibling implementation.

```mermaid
flowchart LR
  U[User / Administrator] --> UI[React 19 + Vite client]
  UI -->|HTTP JSON or multipart with bearer token| API[Node.js + Express API]
  API --> DB[(SQLite database)]
  API -->|POST /api/similarity at FLASK_URL| AI[Nested Flask service; default port 5001]
  AI --> EMB[Sentence Transformers all-MiniLM-L6-v2 in nested copy]
  AI --> FAISS[FAISS IndexFlatL2; top-five or all when selected]
  AI -. root sibling only .-> ALT[Weighted 20/40/40; fixed fallback]
  API --> DOC[PDF / DOCX / TXT text extraction]
  DB --> SEED[10 seed records; source provenance unverified]
```

## 5.2 Component Responsibilities

1. **Client:** renders pages and sends API requests; protected views are a user-interface guard, not the authorization boundary.
2. **Express API:** authenticates users, validates analysis inputs, extracts uploads, fetches candidate records, calls Flask, persists results, and returns reports.
3. **SQLite:** stores user, patent, analysis, bookmark, activity, reset-token, and recovery-code records.
4. **Flask service:** accepts query/candidate JSON and generates similarity response according to whichever implementation is launched.
5. **Text comparison helper:** tokenizes text, removes a stop-word list, builds unigram/bigram concept sets, and reports overlaps/differences. This lexical helper is not an LLM or claim-scope engine.

## 5.3 Analysis Workflow and AI Pipeline

The supported code path is: authenticated user submits typed fields or readable document â†’ Express validates and optionally extracts text â†’ Express queries local SQLite candidates â†’ Express sends query/candidates to configured Flask URL â†’ response scores are selected (explicit selected reference if supplied, otherwise best returned score) â†’ heuristic novelty score is `clamp(100 âˆ’ similarity, 0, 100)` â†’ result and raw matches are persisted â†’ report/history is returned.

The tested nested service concatenates title, abstract, and description, creates a FAISS `IndexFlatL2`, and by default retrieves five candidates before calculating cosine similarity for those results. For an explicitly selected reference, Express sets `includeAll`, and the nested service returns all candidates so the selected record receives a score. Its per-field score values are zero placeholders; only `overall` is calculated. If the model fails to load, the nested service returns HTTP 503. The root sibling implements separate title/abstract/description embeddings with 20/40/40 weighted cosine and returns fixed simulation values if model loading fails. The root copy was not used by the runtime suite. Neither copy has a validated retrieval benchmark or legal patentability probability.

## 5.4 Data Flow and Use-Case Diagrams

```mermaid
flowchart TD
  A[User enters disclosure or uploads file] --> B{Authenticated?}
  B -- No --> C[Reject protected request]
  B -- Yes --> D[Validate required title, abstract, description]
  D --> E[Extract PDF / DOCX / TXT text when uploaded]
  E --> F[Read local candidates from SQLite]
  F --> G[POST query and candidates to configured Flask URL]
  G --> H{Similarity results returned?}
  H -- No --> I[Return error; runtime behavior depends on service]
  H -- Yes --> J[Select reference and derive heuristic score]
  J --> K[Persist analysis in SQLite]
  K --> L[Return report / history data]
```

```mermaid
flowchart LR
  User((User)) --> UC1[Register / sign in]
  User --> UC2[Submit typed disclosure]
  User --> UC3[Upload readable document]
  User --> UC4[Review analysis report]
  User --> UC5[Search local library]
  User --> UC6[Save reference / review history]
  Admin((Administrator)) --> UC7[View admin dashboard / manage users]
```

## 5.5 Sequence Diagram

```mermaid
sequenceDiagram
  actor U as User
  participant C as React client
  participant E as Express API
  participant D as SQLite
  participant F as Configured Flask service
  U->>C: Submit disclosure
  C->>E: POST /api/analysis/submit (Bearer JWT)
  E->>D: Select patent candidates
  D-->>E: Candidate records
  E->>F: POST /api/similarity(query,candidates)
  F-->>E: Candidate scores (service behavior differs)
  E->>D: Insert analysis and raw results
  D-->>E: Record ID
  E-->>C: 201 result / report data
  C-->>U: Display results
```

## 5.6 Entity-Relationship Model and Data Dictionary

```mermaid
erDiagram
  USERS ||--o{ ANALYSIS_HISTORY : owns
  PATENTS ||--o{ ANALYSIS_HISTORY : closest_reference
  USERS ||--o{ SAVED_PATENTS : saves
  PATENTS ||--o{ SAVED_PATENTS : bookmarked
  USERS ||--o{ ACTIVITY_LOGS : generates
  USERS ||--o{ PASSWORD_RESET_TOKENS : requests
  USERS ||--o{ TWO_FACTOR_RECOVERY_CODES : owns
```

| Table | Principal fields | Purpose / notes |
|---|---|---|
| `users` | `id`, `email`, `password_hash`, `full_name`, `role`, preferences, 2FA fields, `created_at` | Account and settings; password hash stored. |
| `patents` | `id`, `patent_number`, `title`, `abstract`, `description`, inventors, assignee, filing date, category | Local candidate records. No `claims` or provenance field in current schema. |
| `analysis_history` | user, title, abstract, claims, description, domain, keywords, novelty score, similarity, closest patent, raw JSON, favorite, timestamp | Persisted user report. |
| `saved_patents` | user, patent, timestamp | Unique user/patent pair. |
| `activity_logs` | level, message, user, timestamp | Application event history. |
| `password_reset_tokens` | user, hashed token, expiry | Password-reset workflow. |
| `two_factor_recovery_codes` | user, hashed code | One-time recovery codes. |

## 5.7 API Interfaces Identified in Source

| Route | Purpose | Authentication / note |
|---|---|---|
| `/health` | Express health response | Public. |
| `/api/auth/*` | Registration, login, 2FA, reset, profile, account functions | Individual route behavior in `auth.js`. |
| `/api/analysis/submit` | Typed analysis submission | Bearer token required. |
| `/api/analysis/upload` | PDF/DOCX/TXT extraction and analysis | Bearer token; 25 MB configured limit; extracted-text limit 300,000 characters. |
| `/api/analysis/history` and `/history/:id` | User report history/details | Bearer token and user scoping. |
| `/api/analysis/patents` | Local patent search | Bearer token; SQL `LIKE` on title, abstract, number. |
| `/api/analysis/similarity` | Similarity-search workspace | Bearer token; calls Flask. |
| `/api/saved-patents/*` | Save/remove/list references | User-scoped. |
| `/api/admin/*` | Administrative metrics and operations | Database-backed role check; access, activity, and role-update paths tested. |
| `/api/activity/page-view` | Authenticated route-visit activity | Writes page path and user ID to activity logs. |
| Flask `/api/similarity` | Candidate similarity processing | Service copy and listening port must be configured. |

# 6. TESTING

## 6.1 Objectives and Method

Testing aims to verify deterministic text-section extraction and lexical overlap behavior, plus selected API workflows. Runtime tests ran against Express and the configured nested Flask service with the cached `all-MiniLM-L6-v2` model, using a disposable SQLite database and temporary accounts. The disposable database and test services were removed after testing; the normal project database was not used as the test target.

## 6.2 Executed Test Cases

**Table 6.2. Unit test results**

| ID | Preconditions / input | Expected result | Actual result | Status |
|---|---|---|---|---|
| UT-001 | Patent disclosure fixture with title, abstract, example claims | Extract title, abstract, claims, and full source text | Assertions passed | Passed |
| UT-002 | Submitted claim and reference disclosure with shared/distinct terms | Return overlaps, distinct concepts, and reference disclosure | Assertions passed | Passed |

**Command:** `node --test tests/unit/patent-comparison.test.cjs`  
**Result:** 2 tests passed, 0 failed.

## 6.3 Runtime Test Cases and Results

**Table 6.3. Runtime test results**

| ID | Preconditions / input | Expected result | Actual result | Status |
|---|---|---|---|---|
| RT-001 | Login, profile request, missing-token protected request, invalid-password login | Valid login/profile succeed; protected request and invalid credentials are rejected | Assertions passed | Passed |
| RT-002 | Typed analysis submission, history readback, deletion | Analysis persists and can be read and deleted | Assertions passed | Passed |
| RT-003 | Submission with explicit reference and claims; TXT disclosure upload | Selected reference, claims, extracted text, and report fields persist | Assertions passed | Passed |
| RT-004 | Save, list, and remove a reference patent | Saved item is returned and can be removed | Assertions passed | Passed |
| RT-005 | RFC 6238 TOTP reference vector | Generated code matches the published test vector | Expected code matched | Passed |
| RT-006 | Temporary account with TOTP enabled and recovery code | 2FA challenge is required; recovery code works once; TOTP login and disable work | Assertions passed | Passed |
| RT-007 | Admin and ordinary accounts; page visit and role update | Ordinary user receives 403; admin sees attributed activity; self-role change is rejected | Assertions passed | Passed |
| RT-008 | TXT upload and extraction readback | Uploaded text is analyzed, persisted, read back, and deleted | Assertions passed | Passed |

**Command:** `node --test tests/runtime-validation/*.test.cjs`  
**Result:** 8 tests passed, 0 failed. The client production build also passed. These are focused behavior checks, not comprehensive system acceptance or retrieval evaluation.

## 6.4 Retrieval Evaluation and Baseline

**Table 6.4. Synthetic smoke-test metrics (not a valid project benchmark)**

| Method | P@3 | R@3 | MRR | nDCG@5 |
|---|---:|---:|---:|---:|
| TF-IDF keyword baseline | 0.333 | 1.000 | 1.000 | 1.000 |
| SBERT evaluator (weighted title/abstract/description fields) | 0.333 | 1.000 | 1.000 | 1.000 |

**Input:** 10 synthetic queries, 10 local seed records, and one constructed relevance label (grade 2) per query. Evaluator: `evaluate_retrieval.py`; CSV inputs and raw output are in `project-documentation/synthetic-evaluation/`. The weighted SBERT configuration in this standalone evaluator is distinct from the tested application service, which concatenates fields and uses FAISS retrieval. Each query was deliberately written to describe a known seed record and labeled relevant to that same record. Perfect recall/ranking scores and equal method scores are expected from this biased, circular smoke test. These values only verify that the evaluator runs; they are **not valid retrieval-performance results, model accuracy, or evidence that TF-IDF and SBERT perform equally**. The local corpus provenance is unverified. Replace this exercise with independently authored queries and assessor-reviewed relevance labels before presenting a real benchmark.

## 6.5 Coverage Limits

| Area | Coverage status |
|---|---|---|
| PDF and DOCX upload, malformed/empty/oversized files, unsupported MIME/content | Not Run; runtime upload coverage exercised TXT only. |
| Cross-user report/bookmark isolation, invalid/expired JWT matrix, password reset email delivery, admin account deletion | Not Run. |
| Browser end-to-end/navigation, accessibility, load/performance, deployment, backup/recovery | Not Run. |
| OCR for scanned documents | Not implemented. |
| Independent retrieval benchmark | Not run; only the labeled synthetic smoke test described in Table 6.4 exists. |

The executed runtime checks establish behavior for the tested paths only; they do not establish retrieval quality, broad security assurance, or end-to-end application acceptance.

## 6.6 Retrieval Metric Definitions

For a query with K retrieved candidates and relevance labels `rel` in {0, 1, 2}, the evaluator uses binary relevance (`rel > 0`) for precision and recall, and graded relevance for nDCG:

- **(6.6.1)** `P@K = relevant candidates in top K / K`.
- **(6.6.2)** `R@K = relevant candidates in top K / R`, where `R` is the number of relevant candidates in the evaluated corpus for that query.
- **(6.6.3)** `MRR = mean(1 / rank of first relevant candidate)` over queries with at least one relevant candidate. The evaluator skips queries with no positive labels.
- **(6.6.4)** `nDCG@K = DCG@K / IDCG@K`, where `DCG@K = sum((2^rel_r - 1) / log2(r + 1))` for ranks `r = 1 ... K`; `IDCG@K` is the DCG of the ideal relevance ordering.

These are metric definitions, not evidence of performance. Table 6.4 uses constructed labels and must not be interpreted as unbiased search quality.

# 7. RESULTS

## 7.1 Verified Implementation Evidence

Repository code contains client pages for login, registration, dashboards, analysis, patent library, reports, history, saved patents, settings, and administration. Express source contains corresponding route groups. SQLite schema stores accounts, patents, reports, saved references, logs, password-reset tokens, and 2FA recovery codes. The upload handler accepts PDF, DOCX, and TXT, extracts readable text, and enforces configured byte/character limits. A lexical comparison helper creates unigram/bigram concept overlaps and differences.

These are source-level confirmations. The two unit tests and eight focused runtime tests recorded in Chapter 6 passed. A local analysis API response was obtained in the runtime suite, but it is one result against the ten-record local demo corpus, not a benchmark. Insert institution-approved screenshots after launching a controlled local instance:

- [SCREENSHOT PLACEHOLDER: landing / login]
- [SCREENSHOT PLACEHOLDER: dashboard]
- [SCREENSHOT PLACEHOLDER: analysis submission]
- [SCREENSHOT PLACEHOLDER: analysis report / reference library]

### Implementation and Validation Status

| Aspect | Implemented | Validation evidence | Status |
|---|---|---|---|
| Authentication and access control | Yes. Bearer-token middleware protects routes; admin role is checked against the database. | Missing-token rejection, 2FA lifecycle, admin denial to an ordinary user, and admin role updates passed. Cross-user report/bookmark isolation remains untested. | Implemented; partly validated. |
| Document text extraction | Yes. PDF, DOCX, and TXT handlers exist; section extraction recognizes supported headings. | Unit fixture parsing passed; runtime TXT upload, extraction, persistence, and readback passed. PDF/DOCX API cases and malformed/oversized/empty-file matrix were not run. | Implemented; partly validated. |
| Similarity scoring | Yes. Express calls the configured Flask endpoint; the nested service is configured to default to port 5001 and the root sibling remains a differing implementation. | Live analysis and selected-reference runtime flows passed with the nested service and cached model. | API flow checked; ranking quality unvalidated. |
| Retrieval quality (P@K, R@K, MRR, nDCG) | Metric definitions and evaluator script exist. | Only a deliberately synthetic, circular 10-query smoke test was run; see Table 6.4. No independent query labels or verified corpus. | Not validated as project retrieval performance. |
| Comparison with TF-IDF baseline | Evaluator computes both methods. | Output exists only for the synthetic smoke test; do not treat the equal scores as evidence of equivalent quality. | Not validated on independent relevance data. |
| Novelty indicator | A heuristic is implemented as `clamp(100 - similarity, 0, 100)`. | The formula is present and exercised as part of analysis flow; no legal or empirical validation establishes patent novelty. | Heuristic implemented; not a measure of legal patent novelty. |
| Claim-to-claim comparison | No. The reference-patent schema has no claims field. | Submitted claims may be compared against reference title/abstract/description; actual reference claims are unavailable. | Not implemented. |

## 7.2 Dataset and Evaluation

The seed script defines ten patent-like records across five categories: Artificial Intelligence, Biotechnology & Healthcare, Green Energy & CleanTech, Internet of Things (IoT), and Robotics & Automation. These categories are directly visible in seed code. The recordsâ€™ origin, identifier correctness, and metadata accuracy are unverified. The project does not contain an independently judged query/reference relevance set or valid benchmark protocol. Retrieval performance is not quantitatively validated. A similarity percentage is a model output; it is not retrieval accuracy. The novelty score is the arithmetic complement of one returned similarity, not a legal novelty assessment.

## 7.3 Corpus Selection Procedure

The repository supports only the following factual description: the seed script contains ten hard-coded records grouped into five technology categories. No documented procedure for choosing these records, sampling rules, inclusion/exclusion criteria, source citation, verification process, update schedule, or licensing was found. Therefore no stronger selection rationale can be supplied. The records must be described as unverified local seed data until independently traced to authoritative sources.

## 7.4 Retrieval Metrics

Table 6.4 contains only the clearly labeled synthetic smoke-test output. No independently judged project query-to-patent relevance set is available, so valid Precision/Recall/nDCG/MRR benchmark results cannot yet be calculated. Do not cite the synthetic values as project retrieval performance.

# 8. CHALLENGES FACED

## 8.1 Repository-Grounded Challenges

1. **Duplicate AI-service copies.** The nested FAISS service is aligned with Express's default `FLASK_URL` and returns HTTP 503 if its model is unavailable. The root sibling uses separate field embeddings and weighted cosine, with fixed fallback values; maintainers should remove or clearly mark the unused copy after confirming deployment scripts.
2. **Data provenance and completeness.** Ten seed records have no cited source; reference claims are absent from the patent schema. Results therefore cannot establish claim-to-claim comparison or comprehensive coverage.
3. **Unvalidated ranking quality.** No labeled benchmark or reproducible evaluation is present.
4. **Document limitations.** PDF extraction is text-based; scanned/image-only documents need OCR, which is not present. Heading-based section extraction may not recognize all formats.
5. **Production hardening.** A one-user admin authorization bypass found during review has been removed, and production startup now requires `JWT_SECRET`. Remaining needs include a safer first-admin bootstrap, limiting CORS, adding rate limits, and defining HTTPS, monitoring, secret rotation, and backup/recovery policies.

These are evidenced implementation/configuration issues, not claims about undocumented personal experiences. The weekly reports describe early API/database connectivity and frontend/backend integration issues as resolved during their reporting periods, but current source alone does not establish the exact corrective changes.

# 9. CONCLUSION AND FUTURE SCOPE

PatentSense has a substantial prototype implementation with account flows, disclosure entry and extraction, local persistence, library/history/report workflows, and similarity-service code. However, the source differs from the proposed weekly-report stack and contains two non-equivalent AI services without an established runtime selection. The ten-record corpus is unverified, and retrieval quality has not been quantitatively evaluated. The system must be presented as a research/demo aid rather than a legal patentability decision tool.

Recommended future work:

1. Retire or clearly mark the unused root AI-service copy; the nested tested service now uses port 5001 and returns an explicit error when the model is unavailable.
2. Remove the fixed simulation fallback from the root sibling if it remains available for launch.
3. Establish a licensed, provenance-tracked dataset and preserve source claims where permitted.
4. Add OCR only if scanned documents are in the approved scope.
5. Define a labeled retrieval benchmark with Precision@K, Recall@K, ranking metrics, a keyword baseline, and repeatable data splits/configuration.
6. Review first-user admin bootstrap, production secret rotation, transport security, CORS policy, rate limiting, log retention/privacy, monitoring, and backup/recovery.
7. Extend tests for PDF/DOCX, negative upload cases, cross-user isolation, and browser acceptance in the isolated test environment.

# REFERENCES

References are numbered alphabetically by author/organization, following the General Guidelinesâ€™ IEEE-style and informative-description requirements. Each description indicates why the source is cited.

[1] European Patent Office. â€œEspacenet patent search.â€ European Patent Office. https://www.epo.org/en/searching-for-patents/technical/espacenet (accessed Nov. 3, 2026). Official EPO service information for patent search and related patent information resources; cited as an existing search platform, not as a benchmark comparison.

[2] Google. â€œGoogle Patents.â€ Google Patents. https://patents.google.com/ (accessed Nov. 3, 2026). Public patent search interface referenced for prior-art discovery context; no claim is made that PatentSense integrates with or matches its coverage.

[3] Hugging Face. â€œsentence-transformers/all-MiniLM-L6-v2.â€ Hugging Face Model Hub. https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2 (accessed Nov. 3, 2026). Model card documents model characteristics; the local runtime loaded this model and returned 384-dimensional embeddings.

[4] J. Johnson, M. Douze, and H. JÃ©gou, â€œBillion-scale similarity search with GPUs,â€ *IEEE Transactions on Big Data*, vol. 7, no. 3, pp. 535â€“547, 2021, doi: 10.1109/TBDATA.2019.2921572. This paper describes vector similarity search methods associated with FAISS, which appears in one repository service copy.

[5] PatentSense project repository. â€œPROJECT_DOCUMENTATION.md,â€ last updated Oct. 17, 2026. Local secondary documentation describing architecture, caveats, and commands. Implementation statements in this report were checked against actual source files, which take precedence.

[6] N. Reimers and I. Gurevych, â€œSentence-BERT: Sentence Embeddings using Siamese BERT-Networks,â€ in *Proc. EMNLP-IJCNLP*, 2019, pp. 3982â€“3992, doi: 10.18653/v1/D19-1410. This research paper introduces siamese/bi-encoder sentence representations relevant to semantic similarity and retrieval.

[7] The Lens. â€œAbout The Lens.â€ Lens.org. https://about.lens.org/ (accessed Nov. 3, 2026). Platform description for patent and scholarly discovery; cited as an existing resource, not as evidence of comparative performance.

# APPENDICES

## Appendix A. Weekly Progress Summary

The following chronology is transcribed/summarized from the supplied `PRJ_IT_5_2026_28.pdf`. These are statements made in weekly reports, not independent verification of the implementation. The report distinguishes each weekâ€™s **reported work** from its **next-week plan**. Semester appears as 5; four student IDs are listed throughout. Signature lines are present in the PDF but signatures/approvals are not asserted here.

| Reporting period | Work reported in that week | Plan stated for the next period |
|---|---|---|
| 13â€“19 Jul 2026 | Patent basics and structure studied; prior art, novelty, patentability, existing search platforms, keyword-search limitations reviewed; problem statement and semantic-analysis motivation identified. | Prepare SRS, requirements, modules, initial architecture and technology stack. |
| 20â€“26 Jul | Initial SRS and functional/non-functional requirements prepared; modules, high-level architecture, proposed stack and roadmap defined. Proposed stack: Next.js, Tailwind, FastAPI, Python, Supabase PostgreSQL, Sentence-BERT, FAISS. | Begin authentication, registration/login UI, user database, auth APIs, frontend. |
| 27 Julâ€“2 Aug | Authentication module started; login/registration interfaces and initial user DB structure; report says registration/login APIs built using FastAPI, validation added, DB connected, initial tests performed. | Continue frontend, dashboard, reusable components, navigation, auth UI. |
| 3â€“9 Aug | Next.js frontend reportedly started; reusable components, login/registration, initial dashboard, navigation, Tailwind styling and authentication flow. | Complete FastAPI backend, connect Supabase, create tables/endpoints, establish frontend/backend communication. |
| 10â€“16 Aug | FastAPI/Supabase connection and database structure reported; endpoints, frontend requests, communication and DB operations tested; initial connectivity issues reported resolved. | Complete authentication integration and role access; test register/login/logout/dashboard; improve security. |
| 17â€“23 Aug | Authentication workflow and FastAPI/Supabase integration reported complete; validation, API tests, basic role-based access and integration fixes reported. | Collect/prepare patent data, define fields/schema, store samples, begin preprocessing. |
| 24â€“30 Aug | Initial patent dataset and fields studied; schema finalized; sample records reportedly stored in Supabase; preprocessing begun. | Complete preprocessing; develop keyword search/filtering and patent detail page. |
| 31 Augâ€“6 Sep | Patent Search Module, keyword search, Supabase connection, filters and patent detail view reported; keyword search called a semantic baseline. | Study/implement Sentence-BERT, generate embeddings, test semantic similarity, integrate AI with FastAPI. |
| 7â€“13 Sep | AI/NLP work started; Sentence-BERT embeddings and semantic similarity tests reported; embedding pipeline connected to FastAPI. | Implement FAISS index, store/retrieve embeddings, Top-K retrieval, connect FAISS to FastAPI. |
| 14â€“20 Sep | Initial FAISS vector search, Sentence-BERT index, query embeddings, ranked Top-K retrieval and sample tests reported. | Improve similarity module; define similarity/novelty indicator, combine metadata, presentation and sample tests. |
| 21â€“27 Sep | Similarity/novelty module and Sentence-BERT/FAISS integration reported; scores ranked and tested on similar/moderately similar/unrelated examples; explicitly described as an AI-assisted indicator, not a legal decision. | Complete results dashboard, display ranked scores/metadata and improve UI. |
| 28 Sepâ€“4 Oct | Results dashboard, ranked results, metadata, visual elements, frontend connection and tests reported. | Integrate frontend/backend/database/AI; connect workflows, history, error handling and end-to-end tests. |
| 5â€“11 Oct | Major integration reported for proposed Next.js/FastAPI/Supabase/Sentence-BERT/FAISS stack; authentication, search, analysis, similarity, dashboard, initial history, errors and end-to-end workflow tests reported. | End-to-end testing, bug fixes, semantic tests, UI improvements, auth/history/API verification, performance and documentation updates. |

**Discrepancy resolution:** The weekly reports document what the team reported and planned at those dates. The present repository establishes a different stack (React/Vite, Express, SQLite, two Flask copies). The current source controls implementation status in this final report; no claim is made that the weekly stack remains active.

## Appendix B. Glossary

| Term | Meaning in this report |
|---|---|
| Prior art | Earlier public technical disclosure potentially relevant to patent examination. |
| Embedding | Numeric vector representation of text produced by a model. |
| Similarity score | A model-derived comparison value between texts/vectors; not accuracy or a legal conclusion. |
| Novelty score | In this repository, a heuristic computed as 100 minus selected similarity, clamped to a 0â€“100 range. |
| Top-K | First K retrieved/ranked candidate records. |
| Provenance | Verifiable source, date, rights/license, and transformation history for dataset records. |

## Appendix C. Missing or Unverified Evidence

- `PROJECT_DOCUMENTATION.docx` was not present; `PROJECT_DOCUMENTATION.md` was inspected.
- The local `all-MiniLM-L6-v2` model loaded from cache and reported 384 dimensions. The nested `PatentSense/ai_service/app.py` service was used in the latest runtime suite after adding its missing Flask imports and aligning its default port with Express's configured URL. The root sibling remains a different implementation; deployments that override `FLASK_URL` must still verify which service is running.
- Seed-record patent identity, metadata, source, and license are unverified.
- No quantitative retrieval benchmark or labeled relevance judgments were present. Runtime browser screenshot capture was attempted but headless Chrome failed before producing an image.
- Names, signatures, mentor, date of approval, and any official declaration wording require institutional confirmation.

### Fig. C.8 Analysis Result Screen

**[SCREENSHOT PLACEHOLDER â€” capture an authenticated analysis-result page from the running local application before academic submission.]** Runtime API tests passed, but no authenticated browser screenshot was captured. No mock or presentation image is substituted. Any later screenshot should be captioned as one run against the unverified ten-record seed set, not as retrieval accuracy or legal novelty.


