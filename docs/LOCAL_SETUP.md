# CrowdCue Local Setup

1. Install dependencies: `npm install`
2. Configure `backend/.env` (copy from `backend/.env.example`) with `MONGODB_URI`, `JWT_ACCESS_SECRET`, and Gmail SMTP (`EMAIL_PROVIDER=gmail`, `SMTP_USER`, `SMTP_APP_PASSWORD`, `EMAIL_FROM`) or `EMAIL_PROVIDER=console`.
3. Configure `frontend/.env` with `VITE_API_BASE_URL=` (empty for local Vite `/api` proxy).
4. Seed sample events & admin (optional): `npx --workspace=@event-ticket/backend tsx src/scripts/seed.ts`
5. Start dev servers: `npm run dev` (Frontend: `http://localhost:5173`, Backend: `http://localhost:4000`).
