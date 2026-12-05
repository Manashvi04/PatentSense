# PatentSense server configuration

The Express server serves the production frontend from `PatentSense/client/dist`.
Build it from the repository root with `npm run build --prefix PatentSense/client`
before running the server in production.

Copy `.env.example` to `.env` and set a stable, random `JWT_SECRET`. The same
secret signs sessions and encrypts authenticator secrets, so do not rotate it
without first migrating or disabling enrolled 2FA devices.

Password recovery sends a one-time link through the SMTP settings in this folder's `.env`.
When running locally without SMTP, the link is written to the server terminal;
in production (`NODE_ENV=production`), recovery fails clearly until SMTP is
configured. Reset links expire after one hour and are stored hashed in SQLite.

Authenticator-based 2FA is configured under Account Settings. Add the displayed
secret to an authenticator app as a time-based (TOTP) account, then verify the
current code to enable it. Authenticator secrets are encrypted in the database.

Patent uploads accept PDF, DOCX, and UTF-8 TXT files up to 25 MB. The server
extracts document text before analysis; image-only/scanned PDFs require OCR and
are not readable by the current text extraction flow.
