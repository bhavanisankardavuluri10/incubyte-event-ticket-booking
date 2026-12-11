# Event Ticket Booking Platform

An original event-ticket booking platform. Milestone 1 provides MongoDB startup/shutdown, normalized unique user records, bcrypt password hashing, email OTP verification, JWT access tokens, authentication middleware, and admin-role authorization. Event and booking functionality remain out of scope.

## Architecture

```text
Browser (React + Vite + Tailwind CSS)
                 | HTTP
                 v
Express routes -> auth middleware -> Zod validation -> controller -> service -> repository -> Mongoose/MongoDB
```

The backend keeps `app.ts` importable for tests and reserves `server.ts` for startup, MongoDB connection, and graceful shutdown. Mail is injected through an in-memory/development adapter in this milestone; no real SMTP or HTTPS email credentials are used.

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

`.env` is local-only and ignored by Git. `.env.example` contains placeholders and is safe to commit. MongoDB and JWT secrets are fail-fast requirements in production. Do not put backend secrets in frontend variables.

| Variable                      | Purpose                             | Milestone 1 behavior                                                  |
| ----------------------------- | ----------------------------------- | --------------------------------------------------------------------- |
| `NODE_ENV`                    | Runtime environment                 | Defaults to `development`; production requires MongoDB and JWT values |
| `PORT`                        | API listen port                     | Defaults to `4000`; must be 1–65535                                   |
| `MONGODB_URI`                 | MongoDB connection                  | Required to start the API; set only in local `.env` or host secrets   |
| `JWT_ACCESS_SECRET`           | Access-token signing secret         | Required in production; must be at least 32 characters                |
| `JWT_ACCESS_EXPIRES_IN`       | Access-token lifetime               | Defaults to `15m`                                                     |
| `FRONTEND_ORIGIN`             | Allowed CORS origin                 | Defaults to `http://localhost:5173`                                   |
| `EMAIL_PROVIDER`              | Mail adapter selection              | Currently only `console` is implemented                               |
| `OTP_TTL_MINUTES`             | Email verification OTP lifetime     | Defaults to `10`                                                      |
| `OTP_MAX_ATTEMPTS`            | Maximum wrong verification attempts | Defaults to `5`                                                       |
| `OTP_RESEND_COOLDOWN_SECONDS` | OTP resend cooldown                 | Defaults to `60`                                                      |

## Authentication endpoints

- `POST /api/auth/register`
- `POST /api/auth/verify-email`
- `POST /api/auth/resend-verification`
- `POST /api/auth/login`
- `GET /api/auth/me`

Public registration always creates the `user` role. Email verification is required before login. OTP codes are generated cryptographically, stored only as bcrypt hashes, expire, have attempt limits, resend cooldown, and are consumed once. JWT access tokens are short-lived HS256 bearer tokens. Refresh tokens and real email payment providers are not implemented.

## Commands

```powershell
npm ci
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

Integration tests use `mongodb-memory-server`; no real MongoDB Atlas credentials are used. Payment collection is not implemented.
