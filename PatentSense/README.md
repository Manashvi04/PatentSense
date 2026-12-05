# PatentSense local development

The active application is in this folder. The root-level `client/` and `ai_service/` folders are duplicate implementations; the commands below start `PatentSense/client/`, `PatentSense/server/`, and the nested AI service.

Open three VS Code terminals from the repository root.

## Terminal 1: AI service

```powershell
cd PatentSense/ai_service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:PORT = "5001"
$env:OPENBLAS_NUM_THREADS = "1"
python app.py
```

The virtual environment must contain the packages in `requirements.txt` and the `all-MiniLM-L6-v2` model must be available locally or downloadable.

## Terminal 2: API server

```powershell
cd PatentSense/server
npm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm start
```

The Express API listens on `http://localhost:5000` and calls the AI service at `http://localhost:5001` by default. For local development, copy `.env.example` to `.env` and replace `JWT_SECRET` with a random secret.

## Terminal 3: Website

```powershell
cd PatentSense/client
npm install
npm run dev
```

Open the Vite URL printed in this terminal, usually `http://localhost:5173`.

For future work, use an isolated SQLite database and test accounts. Do not use the seeded demo records as a verified patent corpus or interpret similarity/novelty scores as legal conclusions.
