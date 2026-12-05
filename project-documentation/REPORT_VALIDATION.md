# PatentSense documentation validation

## Sources inspected

- `General Guidelines.docx`: full document XML text; A4, margins, typography/spacing, report order, headers/footers, section numbering, figure/table caption rules, informative IEEE-style references alphabetized and numbered, spiral binding.
- `PRJ_IT_5_2026_28.pdf`: all 21 pages extracted with `pdftotext -layout`; 12 periods from 13 July to 11 October 2026. Project ID PRJ_IT_5_2026_28; forms say Semester 5 and list IDs 24DIT011, 24DIT006, 24DIT020, 24DIT062. Report Appendix A separates work done and next plans.
- `PatentSense_Presentation.pptx`: all 18 slide texts extracted from OpenXML. Claims about 384-D vectors, FAISS, port 5001, and 68%/32% demo values were checked against code and not accepted as verified results without runtime evidence.
- `PROJECT_DOCUMENTATION.md`, `PatentSense/server/README.md`, frontend manifests/routes, Express manifests/routes, SQLite schema/migrations, auth utilities, seed script, both AI services, and unit/runtime tests.
- `PROJECT_DOCUMENTATION.docx` and independently labeled project evaluation CSVs were not found. `evaluate_retrieval.py` and synthetic smoke-test CSVs now exist in the workspace; their results are not a valid benchmark.

## Deliverables

- `PatentSense_Final_Project_Report.md`: full report in prescribed sequence, four certificate templates, weekly chronology, diagrams, test results, clearly labeled synthetic retrieval smoke-test values, source-grounded dataset description, references, and screenshot placeholder.
- `PatentSense_SRS.md`: full SRS with FR/NFR/SEC/DATA/AI/ERR IDs, use cases, interfaces, data, architecture, evaluation, acceptance, traceability, limitations, and references.
- `evaluate_retrieval.py`: CSV-based TF-IDF and weighted SBERT evaluator, added because it was not in the checkout.
- `project-documentation/generate_synthetic_eval_inputs.py` and `project-documentation/synthetic-evaluation/`: synthetic smoke-test generator, CSV inputs, README, and raw metrics output.
- Existing `architecture.mmd` and `architecture.md` retained.

## Runtime and source findings

- Client: React 19, Vite 8, React Router 7, Tailwind CSS 3. API: Node/Express 4 (port 5000). Database: SQLite/sqlite3. Extraction: pdf-parse, Mammoth, UTF-8 TXT; OCR absent.
- Active frontend: `PatentSense/client/`, selected by `PatentSense/package.json`; root `client/` is a duplicate copy. Express API is `PatentSense/server/`.
- Nested `PatentSense/ai_service/app.py` is the tested default path: missing Flask imports were added; it defaults to port 5001, concatenates disclosure fields, uses FAISS L2 retrieval and cosine scores, and returns HTTP 503 if the model cannot load. Explicit selected-reference requests now ask for all candidates.
- Root `ai_service/app.py` is a non-equivalent sibling: separate field embeddings with 20/40/40 weighted cosine and fixed simulation values if the model fails. It was not used in the latest runtime suite.
- Cached `all-MiniLM-L6-v2` loaded locally and returned 384 dimensions. This confirms the tested local model artifact, not deployment behavior.
- Evaluator ran both methods on 10 constructed synthetic queries and 10 local seed records. Each method returned P@3=0.333, R@3=1.000, MRR=1.000, nDCG@5=1.000, queries=10. Each synthetic query was written to describe its known source record and labeled against that same record; these are biased code-path smoke-test values only, not valid retrieval-performance measurements.
- Express uses `FLASK_URL`, default `http://localhost:5001`, now aligned with the nested service default. The tested API integration used that nested service. The root sibling remains available and a deployment that overrides `FLASK_URL` must verify its target.
- Review found and removed an admin authorization bypass for installations with one user. Admin APIs now check the stored role. The admin page no longer uses fabricated fallback users, logs, or metrics; it shows stored activity and updates roles through the API.
- Production API startup now fails when `JWT_SECRET` is not configured; non-production use of the development fallback emits a warning.
- Authenticated page visits, logout events, and API request method/path/status are written to `activity_logs`; request bodies, tokens, and query strings are excluded. Admin activity list includes the actor when authenticated and refreshes while open.
- Selected-reference analysis failed when the selected patent was outside the top-five response; Express now requests all candidates for that operation. The regression passed in the runtime suite.
- The Express production static path was corrected to `PatentSense/client/dist`. Nested AI service now defaults to port 5001 and disables Flask's debug reloader by default.
- Seed script contains ten records across five code-level categories: Artificial Intelligence, Biotechnology & Healthcare, Green Energy & CleanTech, Internet of Things (IoT), Robotics & Automation. No selection method, provenance, source, or license was found.
- Runtime tests used a disposable SQLite database and temporary accounts; test services, accounts, and database were stopped/removed afterward. The project's default database was not configured as the runtime test database.

## Tests executed

- `node --test tests/unit/patent-comparison.test.cjs` — 2 passed, 0 failed.
- `node --test tests/runtime-validation/*.test.cjs` — 8 passed, 0 failed against isolated Express/SQLite and the loaded nested AI service.
- `npm.cmd run build --prefix PatentSense/client` — passed.
- Production static-serving smoke check — `GET /` returned HTTP 200 and referenced the built `PatentSense/client/dist` asset.
- `npm.cmd run lint --prefix PatentSense/client` — passed with unused-import/variable warnings and one existing React Hook dependency warning in `Pipeline.jsx`.
- Node syntax checks for edited server/tests and Python AST parsing for the nested Flask file — passed.
- Coverage remains focused, not comprehensive: PDF/DOCX upload, invalid/oversized/malformed inputs, cross-user data isolation, password reset email, browser automation, load, and independent retrieval quality were not tested.

## Retrieval evaluation and screenshot

- Synthetic CSV inputs and evaluator output now exist under `project-documentation/synthetic-evaluation/`. The report includes the resulting values but labels them as a non-benchmark smoke test. They must not be represented as retrieval accuracy, unbiased quality measurements, or evidence that either approach is superior/equivalent.
- A valid benchmark still requires independently authored queries and assessor-reviewed relevant-patent labels, preferably on provenance-verified records.
- The seed grouping is verified from code only; a true corpus selection procedure is undocumented.
- DOI metadata was checked: Sentence-BERT DOI `10.18653/v1/D19-1410` matches the ACL Anthology authors/title/proceedings/pages; FAISS paper DOI `10.1109/TBDATA.2019.2921572` resolves to the IEEE article with cited authors, volume/issue/pages/year.
- The selected-reference and analysis requests completed through Express and the nested FAISS service during runtime tests. Browser screenshot capture was not completed. Fig. C.8 remains an honest placeholder; no mock/presentation image is substituted.

## Remaining academic actions

- Confirm candidate names, mentor, academic year, official title, signatures, dates, and declaration/certificate wording.
- Resolve semester mismatch: guideline title says 3rd Semester Report; weekly forms say Semester 5.
- Provide `PROJECT_DOCUMENTATION.docx` if it exists elsewhere.
- Replace the synthetic labels with independent assessor judgments on a provenance-verified corpus before using Table 6.4 as a benchmark. Confirm patent-record provenance/license and retire or clearly mark the duplicate root AI service.
- Capture an authenticated result screenshot from a local browser and replace Fig. C.8 placeholder.

## Conversion limits

- Markdown report and SRS are complete and ready for conversion. Word/PDF conversion remains unavailable: python-docx, Pandoc, LibreOffice/soffice, and usable PDF CLI tools were not present; Word automation failed in the managed logon session. No DOCX/PDF is claimed.
- Apply exact page layout, running headers/footers, page numbers/TOC, figure/table placement, and print layout in Word before submission. Mermaid sources remain editable; no renderer was available.
