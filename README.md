# Event Ticket Booking Platform

An original event-ticket booking platform scaffold. The current baseline is Milestone 0: a React/Vite frontend, an Express API with a health check, validated configuration, and automated smoke tests. Booking, authentication, persistence, and payment are not implemented yet.

## Architecture

```text
Browser (React + Vite + Tailwind CSS)
                 | HTTP
                 v
Express API -> configuration validation (Zod)
```

The frontend and backend are independent npm workspaces. The backend keeps `app.ts` importable for tests and reserves `server.ts` for process startup. Later business behavior belongs in backend modules and services; booking and inventory operations must use MongoDB transactions and idempotency as specified in `AI_CODING_STANDARDS.md` and `PROJECT_BUILD_SOP.md`.

## Prerequisites

- Node.js 20.19 or newer
- npm 10.8 or newer

## Local setup

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

The API listens on port 4000 and exposes `GET /health`. The Vite development server uses port 5173. Start either side independently with `npm run dev:backend` or `npm run dev:frontend`.

`.env` is local-only and ignored by Git. `.env.example` contains placeholders and is safe to commit. The backend validates configuration centrally; database and JWT settings are optional in Milestone 0 because neither database access nor authentication is implemented yet. Do not put backend secrets in frontend variables.

| Variable                      | Purpose                           | Milestone 0 behavior                                                  |
| ----------------------------- | --------------------------------- | --------------------------------------------------------------------- |
| `NODE_ENV`                    | Runtime environment               | Defaults to `development`                                             |
| `PORT`                        | API listen port                   | Defaults to `4000`; must be a valid TCP port                          |
| `MONGODB_URI`                 | MongoDB connection                | Optional until database integration                                   |
| `JWT_ACCESS_SECRET`           | Access-token signing secret       | Optional until authentication; if set, must be at least 32 characters |
| `JWT_ACCESS_TTL`              | Access-token lifetime             | Defaults to `15m`                                                     |
| `FRONTEND_ORIGIN`             | Allowed frontend origin           | Defaults to `http://localhost:5173`                                   |
| `APP_BASE_URL`                | Public application URL            | Defaults to `http://localhost:5173`                                   |
| `EMAIL_PROVIDER`              | Mail adapter selection            | Defaults to `console`; no mail is sent in this milestone              |
| `EMAIL_FROM`                  | Sender identity                   | Optional until email delivery is implemented                          |
| `EMAIL_API_KEY`               | Email provider credential         | Optional until a provider is selected; keep it secret                 |
| `OTP_TTL_MINUTES`             | Email verification OTP lifetime   | Defaults to `10`                                                      |
| `OTP_MAX_ATTEMPTS`            | Maximum OTP verification attempts | Defaults to `5`                                                       |
| `OTP_RESEND_COOLDOWN_SECONDS` | OTP resend cooldown               | Defaults to `60`                                                      |
| `MAX_TICKETS_PER_BOOKING`     | Booking quantity limit            | Defaults to `10`                                                      |

## Commands

```powershell
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

Payment collection is not part of the initial release. No payment credentials or bank/UPI authentication are used by this scaffold.
