# PatentSense System Architecture

```mermaid
flowchart LR
  U[User / Administrator] --> UI[React 19 + Vite client<br/>PatentSense/client]
  UI -->|JSON, multipart, bearer token| API[Express API<br/>port 5000]
  UI -->|Authenticated page views| ACT[Activity audit]
  API --> DB[(SQLite)]
  ACT --> DB
  API -->|FLASK_URL<br/>POST /api/similarity| AI[Nested Flask service<br/>port 5001]
  AI --> EMB[all-MiniLM-L6-v2<br/>384 dimensions]
  AI --> IDX[FAISS IndexFlatL2<br/>then cosine score]
  API --> DOC[PDF / DOCX / TXT extraction]
  DB --> SEED[10 local seed records<br/>provenance unverified]
  AI -. root sibling differs .-> ALT[Weighted field cosine<br/>fixed fallback; not tested path]
```

The tested runtime used `PatentSense/ai_service/app.py`, matching Express's default `FLASK_URL` port. The root `ai_service/app.py` is a separate implementation with weighted field scoring and a fixed model-failure fallback. Page visits and API request metadata are stored in `activity_logs`; request bodies and tokens are not logged.
