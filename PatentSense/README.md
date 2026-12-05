# PatentSense

This folder is the only application source tree. The frontend, API, database, and AI service are all under this directory. Project reports and test materials remain in the repository-root `project-documentation/` and `tests/` folders.

## Start the application

Open two VS Code terminals from the repository root.

### Terminal 1: AI service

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

### Terminal 2: API and website

```powershell
cd PatentSense
npm.cmd install
npm.cmd install --prefix server
npm.cmd install --prefix client
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
npm.cmd run dev
```

This starts the Express API on `http://localhost:5000` and the Vite site, usually on `http://localhost:5173`. The API calls the AI service at `http://localhost:5001`. For local development, set a random `JWT_SECRET` in `server/.env`.

## Password recovery and SMTP

The SMTP settings belong in `PatentSense/server/.env`. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`, then restart the API. Use an SMTP app password where the provider requires one, and never commit `.env`.

Without SMTP, development mode prints the one-hour reset link in the API server terminal; it does not send an email. With SMTP configured, request a reset for an account whose mailbox you can access and check its inbox and spam folder. SMTP provider delivery logs can help diagnose accepted or bounced mail. The application cannot confirm that a message reached a recipient's inbox.

For future work, use an isolated SQLite database and test accounts. Do not use the seeded demo records as a verified patent corpus or interpret similarity/novelty scores as legal conclusions.
