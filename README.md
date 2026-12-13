# CrowdCue — Event Ticket Booking System

CrowdCue is a full-stack event discovery and ticket booking platform built with Node.js, Express, TypeScript, MongoDB (replica-set transactions), React, Vite, and Tailwind CSS.

> **Scope Note:** Payment gateway integration, refund processing, and QR/PDF ticket generation are intentionally out of scope and not implemented.

---

## Table of Contents

1. [Problem Statement](#problem-statement)
2. [Features & Roles](#features--roles)
3. [Technology Stack](#technology-stack)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [Installation & Local Setup](#installation--local-setup)
7. [Environment Configuration](#environment-configuration)
8. [MongoDB Setup](#mongodb-setup)
9. [Admin Provisioning](#admin-provisioning)
10. [Running Frontend & Backend](#running-frontend--backend)
11. [API Overview](#api-overview)
12. [Booking Business Rules](#booking-business-rules)
13. [Inventory Consistency & Transactions](#inventory-consistency--transactions)
14. [Idempotency](#idempotency)
15. [Concurrency Testing](#concurrency-testing)
16. [Running Tests](#running-tests)
17. [Docker Usage](#docker-usage)
18. [Render Deployment](#render-deployment)
19. [Application Screenshots](#application-screenshots)
20. [Limitations & Future Enhancements](#limitations--future-enhancements)
21. [My AI Usage](#my-ai-usage)

---

## Problem Statement

High-demand event ticketing systems must prevent **overselling** when multiple customers attempt to purchase the last remaining tickets simultaneously, while also preventing **duplicate bookings** when clients retry timed-out requests. CrowdCue solves this using MongoDB multi-document ACID transactions (`snapshot` read concern, `majority` write concern) combined with conditional atomic seat updates and SHA-256 request-fingerprinted `Idempotency-Key` enforcement.

---

## Features & Roles

### Customer Role (`user`)

- **Registration & Email Verification:** Sign up with name, email, and password; receive a 6-digit OTP via email (Gmail SMTP in production, console adapter in local development).
- **Authentication:** Login with verified email and password; receives a short-lived HS256 JWT access token.
- **Event Discovery & Search:** Browse published future events with pagination, sorting, category/city filters, and bounded text search.
- **Ticket Booking:** Book 1–10 tickets per request with `Idempotency-Key` UUID protection, generating a unique booking reference and immutable integer-paise price snapshot.
- **Booking History & Cancellation:** View personal bookings (`My Bookings`) and cancel confirmed bookings before the event starts, atomically restoring seats.

### Admin Role (`admin`)

- **Event Management:** Create published events, update event details (with optimistic concurrency `version` check), soft-delete events, and atomically add seats (`add-seats`).
- **Role Protection:** Public registration always assigns `user`; admin accounts cannot be created via public endpoints.

---

## Technology Stack

- **Backend:** Node.js (>=20.19), Express 5, TypeScript, Mongoose 8, Zod, bcrypt, jsonwebtoken, Nodemailer
- **Frontend:** React 19, Vite 6, TypeScript, Tailwind CSS 4, React Router
- **Database:** MongoDB (Replica Set required for multi-document transactions)
- **Testing:** Vitest, Supertest, Testing Library, `mongodb-memory-server` (replica-set mode)
- **Tooling:** npm workspaces, ESLint, Prettier, Docker, Render Blueprint (`render.yaml`)

---

## Architecture

```text
Browser (React + Vite + Tailwind CSS)
                 │ HTTP (JSON + Bearer JWT + Idempotency-Key)
                 ▼
Express Router ──► Auth / Role / Verified-Email Middleware
                 │
                 ▼
Zod Validation ──► Controller ──► Service ──► Repository ──► MongoDB (Replica Set)
                                      │
                                      └──► EmailService (Gmail SMTP / Console)
```

---

## Project Structure

```text
.
├── backend/
│   ├── src/
│   │   ├── clock/          # Injectable clock for deterministic testing
│   │   ├── config/         # Environment validation (Zod)
│   │   ├── db/             # Mongoose connection & graceful shutdown
│   │   ├── errors/         # AppError hierarchy
│   │   ├── middleware/     # JWT auth, role authorization, verified-email guard
│   │   ├── modules/
│   │   │   ├── auth/       # Registration, OTP, login, email adapters
│   │   │   ├── events/     # Event CRUD, search, seat management
│   │   │   └── bookings/   # Transactional booking, idempotency, cancellation
│   │   ├── scripts/        # Local-only dev seed script
│   │   ├── app.ts          # Express app (importable for tests)
│   │   └── server.ts       # HTTP server startup & shutdown
│   ├── tests/              # Unit & integration tests
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/     # Shared UI components
│   │   ├── features/       # Auth, events, bookings, admin pages
│   │   ├── lib/            # API client & helpers
│   │   └── types/          # Shared TypeScript interfaces
│   ├── tests/              # Frontend Vitest + Testing Library tests
│   ├── nginx.conf          # SPA fallback for Docker Nginx
│   └── Dockerfile
├── docs/                   # Architecture, API, Security, Admin & Setup guides
├── prompts/                # AI development prompt summaries & histories
├── docker-compose.yml
├── render.yaml
└── package.json            # npm workspaces root
```

---

## Installation & Local Setup

```powershell
npm ci
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Fill in `MONGODB_URI` and `JWT_ACCESS_SECRET` (at least 32 characters) in `backend/.env`.

---

## Environment Configuration

| Variable                                                               | Scope    | Description                                                         |
| ---------------------------------------------------------------------- | -------- | ------------------------------------------------------------------- |
| `NODE_ENV`                                                             | Backend  | `development`, `test`, or `production`                              |
| `PORT`                                                                 | Backend  | HTTP listen port (default `4000`)                                   |
| `MONGODB_URI`                                                          | Backend  | MongoDB Atlas / replica-set connection string                       |
| `JWT_ACCESS_SECRET`                                                    | Backend  | HS256 signing secret (min 32 chars in production)                   |
| `JWT_ACCESS_EXPIRES_IN`                                                | Backend  | Token TTL (default `15m`)                                           |
| `FRONTEND_ORIGIN`                                                      | Backend  | Allowed CORS origin (e.g. `http://localhost:5173`)                  |
| `EMAIL_PROVIDER`                                                       | Backend  | `console` (local) or `gmail` (production SMTP)                      |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE`                              | Backend  | Gmail SMTP settings (`smtp.gmail.com`, `465`, `true`)               |
| `SMTP_USER` / `SMTP_APP_PASSWORD` / `EMAIL_FROM`                       | Backend  | Gmail credentials & sender address                                  |
| `OTP_TTL_MINUTES` / `OTP_MAX_ATTEMPTS` / `OTP_RESEND_COOLDOWN_SECONDS` | Backend  | OTP lifecycle limits                                                |
| `VITE_API_BASE_URL`                                                    | Frontend | Empty in dev (uses Vite `/api` proxy); deployed backend URL in prod |

---

## MongoDB Setup

Booking creation and cancellation use MongoDB multi-document ACID transactions (`session.withTransaction`). A **replica set** is required:

- **Production:** MongoDB Atlas M0/dedicated clusters provide replica sets out of the box.
- **Testing:** `mongodb-memory-server` is configured in replica-set mode (`MongoMemoryReplSet`).

---

## Admin Provisioning

Public registration (`/api/auth/register`) always creates `user` accounts. The development seed script (`backend/src/scripts/`) is blocked from running in `NODE_ENV=production`. For production, provision or promote an admin user directly in MongoDB Atlas (see [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md)).

---

## Running Frontend & Backend

```powershell
# Run both concurrently
npm run dev

# Or independently
npm run dev:backend   # http://localhost:4000 (health: GET /health)
npm run dev:frontend  # http://localhost:5173
```

---

## API Overview

- **Health:** `GET /health`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `POST /api/auth/login`, `GET /api/auth/me`
- **Events:** `GET /api/events`, `GET /api/events/search`, `GET /api/events/:id`, `POST /api/events` (admin), `PUT /api/events/:id` (admin), `DELETE /api/events/:id` (admin), `POST /api/events/:id/add-seats` (admin)
- **Bookings:** `POST /api/events/:id/book` (verified user + `Idempotency-Key`), `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` (owner)

See [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) for full request/response schemas.

---

## Booking Business Rules

- Only verified users (`emailVerifiedAt != null`) can book tickets.
- Quantity must be an integer between `1` and `10`.
- Events must be `published`, not soft-deleted, and not yet started (`startsAt > now`).
- Prices are stored and snapshotted in integer **paise** to avoid floating-point rounding errors.
- Cancellations are only allowed for `confirmed` bookings owned by the requester before `startsAt`.

---

## Inventory Consistency & Transactions

`reserveSeats` executes inside a MongoDB transaction (`readConcern: "snapshot"`, `writeConcern: { w: "majority" }`):

1. Atomically decrements `seatsAvailable` only if `seatsAvailable >= quantity`, `status === "published"`, `deletedAt === null`, and `startsAt > now`.
2. Inserts the `Booking` document with an opaque reference and price snapshot.
3. If any step fails, the entire transaction rolls back—no partial bookings or leaked inventory.

---

## Idempotency

`POST /api/events/:id/book` requires an `Idempotency-Key` UUID header. A unique compound index `{ userId, idempotencyKey }` combined with a SHA-256 request fingerprint (`eventId` + `quantity`) guarantees:

- **Same user + same key + same payload:** Returns the original booking without decrementing inventory again.
- **Same user + same key + different payload:** Rejected with `409 IDEMPOTENCY_KEY_REUSED`.

---

## Concurrency Testing

Integration tests run against a real `MongoMemoryReplSet` (no mocked transactions) and verify:

- **20 users competing for 10 tickets:** Exactly 10 succeed (`201`), 10 fail (`409`), `seatsAvailable === 0`.
- **Two users competing for the last 1 ticket:** Exactly 1 succeeds, 1 fails, `seatsAvailable === 0`.
- **Two users competing for the last 2 tickets:** Both request 2 tickets; exactly 1 succeeds, 1 fails, 1 booking of quantity 2 persisted, `seatsAvailable === 0`.
- **Multi-seat competition (7 remaining, two requests of 4):** Exactly 1 succeeds, 1 fails, `seatsAvailable === 3`.
- **Concurrent same-key idempotency retries:** Only 1 logical booking created.
- **Concurrent cancellation requests:** Inventory restored exactly once.

---

## Running Tests

```powershell
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
```

---

## Docker Usage

```powershell
docker compose up --build
```

- `backend/Dockerfile`: Multi-stage Node 20 Alpine build exposing port `4000`.
- `frontend/Dockerfile`: Multi-stage Vite build served by `nginx:alpine` on port `80` with `frontend/nginx.conf` SPA fallback.

---

## Render Deployment

`render.yaml` defines a Render Blueprint with:

1. **`crowdcue-api` (Web Service):** `npm install && npm run build --workspace @event-ticket/backend`, `npm run start --workspace @event-ticket/backend`, health check `/health`.
2. **`crowdcue-web` (Static Site):** `npm install && npm run build --workspace @event-ticket/frontend`, publish `frontend/dist`, rewrite `/* -> /index.html`.

Set these secrets/env vars in the Render Dashboard (never in `render.yaml`):

- Backend: `MONGODB_URI`, `JWT_ACCESS_SECRET`, `FRONTEND_ORIGIN`, `SMTP_USER`, `SMTP_APP_PASSWORD`, `EMAIL_FROM`
- Frontend: `VITE_API_BASE_URL`

---

## Application Screenshots

- [Desktop Event Discovery](docs/screenshots/discovery-desktop.png)
- [Mobile Event Discovery](docs/screenshots/discovery-mobile.png)
- [Login](docs/screenshots/login.png)
- [Registration](docs/screenshots/register.png)

---

## Limitations & Future Enhancements

- **No Payment Gateway / Refunds:** Booking confirmation does not charge a card or issue refunds on cancellation.
- **No QR / PDF Tickets:** Individual ticket barcodes and check-in scanning are not implemented.

---

## My AI Usage

- **Tools Used:** Antigravity (Gemini) and GitHub Copilot.
- **Contributions:** Assisted with monorepo scaffolding, Zod validation schemas, transactional booking/cancellation logic, concurrency integration tests, frontend React components, and documentation/deployment configuration.
- **Human Review & Verification:** All generated code, security boundaries, and concurrency tests were reviewed, executed, and verified against `vitest`, `tsc`, `eslint`, and `vite build`.
- **Prompts & Histories:** Summarized development prompts are stored in [prompts/DEVELOPMENT_PROMPTS.md](prompts/DEVELOPMENT_PROMPTS.md) with all secrets and personal data omitted.
