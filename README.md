# Event Ticket Booking Platform

An original event-ticket booking platform. Milestones 1–4 provide MongoDB startup/shutdown, email-verified authentication, event management, transactional ticket booking with inventory protection and idempotency, and transactional booking cancellation. Payments, QR tickets, and booking UI remain out of scope.

## Architecture

```text
Browser (React + Vite + Tailwind CSS)
                 | HTTP
                 v
Express routes -> auth middleware -> Zod validation -> controller -> service -> repository -> Mongoose/MongoDB
```

The backend keeps `app.ts` importable for tests and reserves `server.ts` for startup, MongoDB connection, and graceful shutdown. Mail uses an in-memory/development adapter; no real SMTP or HTTPS email credentials are used. Booking creation requires MongoDB replica-set transaction support; tests use `mongodb-memory-server` in replica-set mode.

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

The frontend uses relative `/api` requests through the local Vite proxy. Set `VITE_API_BASE_URL` only when the frontend and API are hosted on different origins; this is a public API base URL, never a secret. The root `.env.example` contains it blank by default.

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

## Event endpoints

- `POST /api/events` (admin): create a published event. Public creation cannot set roles.
- `GET /api/events` (public): list published, non-deleted future events with pagination and sorting.
- `GET /api/events/search` (public): bounded text search across event name, category, venue, city, and code, with optional category/city filters.
- `PUT /api/events/:id` (admin): update editable event fields with a required `version` for optimistic concurrency. `seatsAvailable` is never editable; changing `totalSeats` preserves the derived sold-seat count.
- `DELETE /api/events/:id` (admin): soft-delete by setting `deletedAt`; deleted events are excluded from public reads.
- `POST /api/events/:id/add-seats` (admin): atomically increments total and available seats.
- `GET /api/events/:id` (public): retrieve a published, non-deleted future event.

Event codes are normalized uppercase and protected by a unique database index. Prices are safe integer paise. Listing is capped at 50 items per page and page numbers at 1,000. Search input is length-limited and uses MongoDB text search rather than user-built regular expressions.

## Booking endpoints

- `POST /api/events/:id/book` (verified user): requires an `Idempotency-Key` UUID and an integer quantity from 1 to 10. A conditional inventory decrement and booking insert run in one MongoDB transaction. The booking stores an opaque reference, request fingerprint, and immutable integer-paise price snapshot.
- `GET /api/bookings/me` (authenticated): returns only the current user's bookings with event details and bounded pagination.

Idempotency is scoped by the unique `{ userId, idempotencyKey }` index. A repeated key with the same event and quantity returns the original booking; changed request data returns `409 IDEMPOTENCY_KEY_REUSED`.

- `POST /api/bookings/:id/cancel` (owner): transactionally changes a confirmed booking to cancelled and restores its exact quantity, only before the event starts. The conditional booking transition and capacity-guarded inventory increment commit or roll back together.

Individual ticket/QR records and check-in remain deferred until the core frontend milestone, as allowed by the SOP. No payment or refund processing is implemented.

## Frontend routes

- `/` event discovery, search, category/city filters
- `/events/:id` event details and booking
- `/register`, `/verify-email`, `/login` account flows
- `/bookings` authenticated booking history and cancellation
- `/admin` admin-only event and inventory management

Access tokens are kept in tab-scoped `sessionStorage` and cleared on sign out or failed session verification; passwords are never persisted. Email OTP delivery uses the backend's current development adapter, which does not send real email. To complete verification outside tests, configure a delivery adapter in a later milestone.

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

## Screenshots

- [Event Discovery (Desktop)](docs/screenshots/discovery-desktop.png)
- [Event Discovery (Mobile)](docs/screenshots/discovery-mobile.png)
- [Sign In](docs/screenshots/login.png)
- [Create Account](docs/screenshots/register.png)

## My AI Usage

- **Tools Used**: GitHub Copilot and Google Antigravity (Gemini).
- **How They Were Used**: Assisted with scaffolding the TypeScript/Express/React monorepo, writing unit and integration tests (Vitest, Supertest, React Testing Library), debugging Zod validation and Gmail SMTP integration, and generating documentation.
- **Verification**: All generated code, concurrency/idempotency logic, and security boundaries were independently reviewed and verified against automated tests (`npm test`), TypeScript (`npm run typecheck`), ESLint (`npm run lint`), and production builds (`npm run build`).
