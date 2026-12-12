# Environment and Connectivity Report

## 1. Environment Files & Runtime Loading
- **`backend/.env`**: Loaded by `dotenv/config` in `backend/src/server.ts` and validated by `backend/src/config/env.ts`. Contains `NODE_ENV`, `PORT`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `FRONTEND_ORIGIN`, `EMAIL_PROVIDER`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_APP_PASSWORD`, `EMAIL_FROM`, `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`.
- **`frontend/.env`**: Loaded by Vite (`VITE_API_BASE_URL=`). Only `VITE_`-prefixed variables are exposed to the client bundle.
- **Git Hygiene**: `.env`, `backend/.env`, and `frontend/.env` are ignored by `.gitignore`; `backend/.env.example` and `frontend/.env.example` contain empty placeholders only.

## 2. Development & Production API Connectivity
- **Development**: `frontend/vite.config.ts` proxies `/api` to `http://localhost:4000`. `frontend/src/lib/api.ts` uses `/api` when `VITE_API_BASE_URL` is empty.
- **Production**: `VITE_API_BASE_URL` sets the deployed backend origin without hardcoding `localhost`.
- **CORS**: `backend/src/app.ts` allows `config.frontendOrigin` (`http://localhost:5173` locally) with `credentials: true`.

## 3. Verification Results
- `npm run lint`, `npm run typecheck`, `npm run build`, `npm audit` (0 vulnerabilities), and `npm test` (13/13 frontend, 100/100 backend) all pass.
- Live backend (`http://localhost:4000/health`) and frontend proxy (`http://localhost:5173/api/events`) verified.
- **Gmail SMTP**: Configured in `backend/src/config/env.ts` and `backend/src/modules/auth/email.service.ts`; live SMTP delivery requires real `SMTP_USER`, `SMTP_APP_PASSWORD`, and `EMAIL_FROM` in `backend/.env` when `EMAIL_PROVIDER=gmail`.
