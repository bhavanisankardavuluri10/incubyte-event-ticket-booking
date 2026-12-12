# OTP & Gmail SMTP Diagnostic Report

## Root Cause
Running `parseEnv(process.env)` against `backend/.env` showed:
- `emailProvider: console`
- `smtpHost: smtp.gmail.com`, `smtpPort: 465`, `smtpSecure: true`

Because `EMAIL_PROVIDER` in `backend/.env` is set to `console`, `createEmailService(config)` instantiated `DevelopmentEmailAdapter` (in-memory/console only) instead of `GmailSmtpEmailAdapter`.

## Required Fix
1. In `backend/.env`, change `EMAIL_PROVIDER=console` to `EMAIL_PROVIDER=gmail`.
2. Ensure `SMTP_USER`, `SMTP_APP_PASSWORD`, and `EMAIL_FROM` are populated in `backend/.env`.
3. Restart the backend (`npm run dev` in `backend/`) so it prints:
   `SideStage API listening on port 4000 (email=gmail)`.
