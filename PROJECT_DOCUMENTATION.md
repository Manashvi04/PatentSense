# PatentSense Project Documentation

**Last updated:** 2026-10-17  
**Project type:** Full-stack patent-disclosure and prior-art similarity application  
**Repository layout:** React/Vite client, Node/Express API, SQLite database, and a Python/Flask similarity service

## 1. Project purpose

PatentSense lets a user submit an invention disclosure, compare it with patent records in the application's local reference library, and review a similarity-based report. It includes account management, saved references, analysis history, and administrative views.

PatentSense is a research/demo aid. Its scores and text comparisons are not a patentability opinion, legal advice, or a substitute for a professional patent search. The current local corpus is small and the project has not established measured model accuracy.

## 2. Technology stack

| Layer | Technology | Location |
|---|---|---|
| Frontend | React 19, JavaScript/JSX, Vite 8, React Router 7, Tailwind CSS 3, Lucide icons | `client/` |
| Backend API | Node.js, Express 4 | `PatentSense/server/` |
| Database | SQLite via `sqlite3`; database file is `PatentSense/server/db/patentsense.db` | `PatentSense/server/db/` |
| Similarity service | Python, Flask, Flask-CORS, NumPy, Sentence Transformers; FAISS is used by one service copy | `PatentSense/ai_service/` and `ai_service/` |
| Document extraction | `pdf-parse` for PDF, Mammoth for DOCX, UTF-8 decoding for TXT | `PatentSense/server/routes/analysis.js` |
| PDF report output | jsPDF and html2canvas | `client/` |
| Tests | Node.js built-in test runner (`node --test`) | `tests/` |

The client package scripts are `npm run dev`, `npm run build`, and `npm run lint`. The API package script is `npm start`.

## 3. Main user functionality

### Accounts and security

- User registration and sign-in.
- The first registered account is assigned the `admin` role; later accounts are assigned `user`.
- Passwords are hashed with bcryptjs (work factor 10).
- Signed access tokens use JSON Web Tokens (JWT) and expire after 24 hours.
- Optional authenticator-app two-factor authentication (TOTP), with a five-minute login challenge.
- Eight one-time recovery codes are generated when two-factor authentication is enabled. Recovery codes are stored as SHA-256 hashes.
- Password recovery uses a cryptographically random, single-use token. Only its SHA-256 hash is stored; the token expires after one hour.
- Password reset delivery uses Nodemailer/SMTP. In local development, the API reports reset links in its server terminal when SMTP is not configured; production requires SMTP.
- Account deletion verifies the current password and removes associated user records.
- Profile/preferences include organization, research interests, theme, notifications, and language fields.

### Patent analysis

Two submission modes are available:

1. **Enter patent information:** title, abstract, claims, detailed description, technology domain, and at least one keyword are required by the form.
2. **Upload a document:** PDF, DOCX, and TXT are accepted. The upload limit is 25 MB; extracted text is limited to 300,000 characters.

For readable structured documents, title, abstract, and claims headings are extracted when recognized. The submitted claims are saved and included in the similarity query.

On a normal upload, the reported technology domain is inferred from the category of the closest matching reference patent. When analysis starts from a specific Patent Library entry, that reference is passed through the form and upload/submit request so the report compares against that selected patent rather than silently substituting another match.

The API returns a novelty score, similarity score, closest reference, and top matches. The detailed report includes the selected reference's available abstract, shared text concepts, and terms in the submitted disclosure not found in the reference text.

### Library, history, reports, and administration

- Browse, search, and filter the local patent library.
- Open patent records and save/unsave library references.
- View a user's analysis history, search/sort reports, mark favorites, and delete reports.
- Save or remove the closest reference from a report.
- Download a generated PDF report.
- Dashboard statistics and administrative statistics/user management.
- A guarded similarity-search screen is present.

## 4. NLP, model, and scoring

### Embedding model

The Flask implementation loads the Hugging Face Sentence Transformers model **`all-MiniLM-L6-v2`** when the dependency and model are available. Its text embeddings are compared with cosine similarity in the nested service implementation. The sibling service implementation builds a FAISS `IndexFlatL2` index over candidate embeddings and then computes cosine similarity for returned candidates.

There are currently two different implementations, and they should not be treated as interchangeable:

- `PatentSense/ai_service/app.py` computes per-field title/abstract/description cosine scores and weights them 20%/40%/40%. If the model cannot load, its fallback currently returns fixed similarity values (22/18/14/17), which are simulation values, not analysis.
- `ai_service/app.py` uses a FAISS top-five retrieval step, then computes cosine scores for returned documents. Its per-field values are currently zero, and if model loading fails its request path still attempts to use the missing model rather than providing a valid measured fallback.

The API defaults to `FLASK_URL=http://localhost:5001`; verify which service file is actually launched for that URL. Consolidating the two implementations is important before relying on scores.

The Express API sends the submitted title, abstract, description, and (when present) claims to the configured Flask endpoint. If a user selected a library reference, Express uses that reference's returned similarity score as the report's closest-reference score. Otherwise it selects the highest-scoring candidate.

### Novelty score

The current formula is:

```text
similarityPercentage = selected/best reference overall similarity
noveltyScore = clamp(100 - similarityPercentage, 0, 100)
```

This is a heuristic derived from the similarity score. It is **not** a trained novelty classifier and does not establish that an invention is novel or patentable.

### Report concepts

The report's matching concepts and distinct terms are produced by local text processing (tokenization, stop-word filtering, unigram/bigram overlap). They are not produced by a large language model, and the project does not contain a generative LLM assessment. The explanatory report notes are based on the available text comparison.

### Accuracy: what is and is not known

- **Measured accuracy: not available.** No labeled evaluation set, ground-truth relevance judgments, test split, or reported precision/recall/F1/accuracy benchmark is present in the project.
- Similarity percentages are model similarity outputs, not percentages of correctness.
- The novelty percentage is a transformation of similarity, not an empirical probability.
- Local test cases verify API behavior and expected comparison data flow; they do **not** validate scientific model quality or patent-search recall.
- The reference corpus is a small local seed database (10 records at the time this documentation was written), not a comprehensive patent corpus.

Do not describe the system as “X% accurate” unless a separate, reproducible evaluation has been designed and run against a suitable labeled patent-search dataset.

## 5. Authentication and authorization details

### Authentication

- Passwords: bcrypt hashes (bcryptjs, cost/work factor 10).
- Access session: bearer JWT signed by the API; default expiration 24 hours.
- Two-factor challenge JWT: five-minute expiration; a successful TOTP or recovery-code check issues the normal access JWT.
- TOTP uses 30-second time steps and permits a one-step time window on either side.
- TOTP secrets are encrypted with AES-256-GCM using a key derived from `JWT_SECRET`.
- Reset tokens are random, hashed before storage, expire after one hour, and are deleted when used.
- The frontend stores the access token and user payload in browser `localStorage`; requests send the token in the `Authorization: Bearer ...` header.

### Authorization

- `authenticateToken` protects analysis, saved-patent, and other user-specific API endpoints.
- Analysis history, bookmarks, and account operations are scoped to the authenticated user ID.
- Administrator routes perform a database role check and accept `admin` or `user` role values as appropriate.
- Current implementation has a local-development convenience: when there is only one registered user, the admin guard lets that user through even if their stored role is not `admin`. This should be reviewed/removed for a multi-user production deployment.
- Frontend route protection is a UX layer; the API's middleware and role checks are the actual server-side authorization boundary.

### Configuration security

Set a unique, long, stable `JWT_SECRET` in `PatentSense/server/.env`. It signs sessions and derives the encryption key for TOTP secrets; changing it invalidates existing tokens and can make previously encrypted TOTP secrets undecryptable. Never commit `.env` credentials. Configure SMTP for production password recovery.

## 6. API and data overview

The Express API defaults to port **5000**. The Python similarity service URL defaults to `http://localhost:5001` and can be configured with `FLASK_URL`. The Vite development proxy forwards `/api` to port 5000.

Main route groups:

| Route group | Purpose |
|---|---|
| `/api/auth` | Register/login, 2FA, password recovery/reset, profile, account deletion |
| `/api/analysis` | Typed/upload analysis, history, report detail, favorites, stats, patent library, similarity |
| `/api/saved-patents` | User-specific saved reference patents |
| `/api/admin` | Admin metrics, user list, roles, user administration |
| `/health` | Express health response |
| Flask `/health` | Similarity service/model load status |
| Flask `/api/similarity` | Embedding similarity search |

SQLite tables include:

- `users`: account, profile/preferences, role, and two-factor settings.
- `patents`: reference patent identifier, title, abstract, description, applicant/inventor metadata, date, and category.
- `analysis_history`: submitted disclosure, claims, domain, score, closest patent, raw top-match results, favorite state, and timestamp.
- `saved_patents`: user-to-patent bookmarks.
- `activity_logs`: account and application activity.
- `password_reset_tokens`: hashed reset tokens and expiration.
- `two_factor_recovery_codes`: hashed one-time recovery codes.

The server initializes the schema and applies column migrations at startup, then seeds the reference corpus if needed.

## 7. Current implementation status

### Implemented and verified

- React client build succeeds.
- Account flows, JWT authentication, password hashing, optional TOTP, reset flow, and role-protected administration are implemented.
- Analysis submissions persist in SQLite and can be read back in report/history views.
- PDF/DOCX/TXT upload extraction and upload-size checks are implemented.
- Claims are carried through typed and uploaded analysis flows and persisted.
- A Patent Library selection can be passed through submission so the report uses the explicitly selected reference.
- Upload domain is derived from the matched reference category instead of storing “Uploaded Document Analysis”.
- Save/unsave, report/history, and report PDF flows are implemented.
- Focused unit/API tests cover extraction, comparison, persistence, auth rejection, and selected-reference handling.
- Most recent recorded verification for the focused comparison flow: unit tests passed (2/2), API flow passed (1/1), frontend production build passed. The client lint command completes with pre-existing unused-import warnings.

### Important limitations / known work remaining

1. **No validated accuracy metric.** Build a labeled benchmark and report precision@k/recall@k, ranking metrics, and score calibration before making accuracy claims.
2. **Small reference corpus.** Replace or augment the 10-record local corpus with a maintained, properly licensed and up-to-date patent source.
3. **Reference claims are absent.** The local patent schema has abstract/description but no source claims. Reports therefore compare the submitted claims against available reference disclosure text (typically its abstract), not actual source-patent claims.
4. **Text comparison is lexical.** Token/bigram overlap cannot reliably identify legal claim scope, technical equivalence, anticipation, or infringement.
5. **PDF extraction is text-based.** Scanned/image-only PDFs need OCR; OCR is not currently implemented. Section extraction depends on document headings and may not identify every formatting style.
6. **Similarity-service copies/configuration need consolidation.** The repository contains both `ai_service/app.py` and `PatentSense/ai_service/app.py`, with different field scoring, retrieval, and fallback behavior (details above). Confirm `FLASK_URL` and the launched service's working directory, consolidate to one canonical service, and replace simulation values with an explicit unavailable/error response so they cannot be mistaken for analysis.
7. **Top-match behavior and scale need review.** Validate that selected-reference scoring is always available from the AI response and handle larger corpora using an explicit retrieval/reranking design.
8. **Production hardening.** Remove the single-user admin bypass, use a secrets manager/environment-specific secrets, configure production CORS/HTTPS and SMTP, add rate limits/monitoring, and validate backup/restore procedures.
9. **Coverage gaps.** Continue expanding tests for OCR (after implementation), DOCX/PDF edge cases, two-factor recovery, password reset email, administrative authorization, concurrent submissions, and browser end-to-end flows.

## 8. Running locally

From the repository root in PowerShell:

```powershell
# Terminal 1: backend
npm start --prefix PatentSense/server

# Terminal 2: frontend development server
npm run dev --prefix client

# Terminal 3: Python similarity service
# Activate the environment containing PatentSense/ai_service/requirements.txt,
# then start the selected canonical Flask app on port 5001.
```

The backend reads `PatentSense/server/.env`; use `.env.example` as a template. Ensure `FLASK_URL` points to the Flask service actually running on port 5001. The production Express server serves `client/dist`, so build the client before relying on that static production path:

```powershell
npm run build --prefix client
```

If port 5000 is already occupied by the API, do not start a second copy; stop/restart the existing API process or use its current instance.

## 9. Project paths

- Frontend: `client/src/`
- Frontend routes: `client/src/App.jsx`
- Frontend API client: `client/src/utils/api.js`
- Main analysis UI: `client/src/pages/NewAnalysis.jsx`, `Pipeline.jsx`, `AnalysisResult.jsx`
- Patent Library: `client/src/pages/PatentLibrary.jsx`
- API server: `PatentSense/server/server.js`
- Analysis API: `PatentSense/server/routes/analysis.js`
- Authentication API: `PatentSense/server/routes/auth.js`
- Admin API: `PatentSense/server/routes/admin.js`
- SQLite schema/migrations: `PatentSense/server/db/database.js`
- Seed corpus: `PatentSense/server/db/seed.js`
- Comparison text processing: `PatentSense/server/utils/patentComparison.js`
- Python similarity service: `PatentSense/ai_service/app.py` and sibling `ai_service/app.py`
- Tests: `tests/unit/` and `tests/runtime-validation/`
