# Project Build SOP --- Event Ticket Booking Platform

**Repository:**
https://github.com/bhavanisankardavuluri10/incubyte-event-ticket-booking\
**Project name:** Event Ticket Booking Platform\
**Reference experience:** BookMyShow-style discovery and booking UX
(inspiration only)\
**Assessment deadline:** 13 December 2026, 10:00 PM IST\
**Status:** Initial implementation plan; update this document as
decisions are verified.

------------------------------------------------------------------------

## 1. Product vision

Build a secure, responsive event ticket booking application where
customers can discover events, register and verify their email, book
tickets without overselling, receive booking/ticket confirmations, view
or cancel eligible bookings, and present unique QR tickets for one-time
check-in. Administrators can manage events and inventory.

The goal is not to clone BookMyShow or implement every feature of a
commercial ticketing platform. The goal is to demonstrate serious
software engineering: clear requirements, TDD, secure identity, database
integrity, concurrency safety, idempotency, reliable email, ticket
validation, maintainable code, CI, and a deployed first release.

## 2. Product scope and release strategy

### Release 1 --- assessment-critical and deployable

-   User registration and login.
-   Email verification OTP if the email provider can be configured
    safely; otherwise provide a development mail adapter and document
    the deployment limitation.
-   Role-based admin access.
-   Admin event create, update, delete/soft-delete, and add-seats.
-   Public upcoming event list, search, filters, and pagination.
-   Authenticated booking with ticket quantity validation.
-   Atomic inventory decrement and MongoDB transaction.
-   Idempotency key support for duplicate/retried booking requests.
-   Booking history and cancellation with one-time inventory
    restoration.
-   Price snapshot at booking time.
-   Responsive BookMyShow-inspired event discovery and booking UI.
-   Automated tests for all critical business rules.
-   README, setup guide, environment example, screenshots, test report,
    and AI usage disclosure.
-   GitHub Actions CI and first deployment after a reproducible local
    build.

### Release 1.1 --- valuable extension if the critical release is stable

-   One QR code per individual ticket.
-   Admin/staff check-in screen and one-time ticket redemption.
-   Booking confirmation email and resend policy.
-   Admin dashboard metrics and event sales summary.
-   Playwright end-to-end tests.

### Deferred / explicitly not promised

-   Live payment collection.
-   Refund processing.
-   Seat maps and choosing numbered seats.
-   Waitlists, multi-currency, dynamic pricing, distributed
    microservices.
-   Native mobile apps.
-   High-availability/large-scale infrastructure and formal compliance
    certification.

Do not sacrifice atomic booking, cancellation correctness, tests, or
submission requirements to implement optional UI polish.

## 3. Important product decisions

  -----------------------------------------------------------------------
  Question                            Decision
  ----------------------------------- -----------------------------------
  Does the assessment require payment No. Initial release uses booking
  gateway?                            confirmation / clearly labelled
                                      simulated payment.

  Can we use Razorpay?                Only later in test mode if time and
                                      credentials permit. Never use live
                                      payment credentials for this
                                      assessment.

  Does the app ask for a bank/UPI     No. That is handled by the payment
  OTP?                                provider/bank. We must never
                                      collect it.

  What is our OTP?                    Email ownership verification during
                                      registration, not payment
                                      authentication.

  Is OTP required for every booking?  No. Verify the account once; use
                                      normal authenticated booking
                                      thereafter.

  Does Nodemailer send OTP?           Use a mail adapter. Nodemailer can
                                      support local SMTP/dev. For cloud
                                      delivery, prefer an HTTPS email API
                                      adapter if SMTP egress is
                                      restricted.

  How do we stop duplicate booking?   Idempotency-Key + request
                                      fingerprint + unique database
                                      index + transaction.

  How do we stop overselling?         Conditional atomic seat decrement
                                      inside a transaction with booking
                                      insert.

  What does a QR code represent?      A unique ticket token per ticket,
                                      not a user ID or sequential
                                      database ID.

  Can a QR be scanned twice?          First valid scan atomically changes
                                      ticket `issued -> used`; later
                                      scans are rejected.

  What database?                      MongoDB Atlas, with replica-set
                                      transaction support.

  What backend?                       Node.js + TypeScript + Express,
                                      matching the assessment's allowed
                                      options and keeping the stack
                                      unified.
  -----------------------------------------------------------------------

## 4. User roles and permissions

### Customer (`user`)

-   Register, verify email, log in, log out.
-   Browse/search/filter upcoming events.
-   View event details and availability.
-   Book one or more tickets within configured limits.
-   View own bookings and tickets.
-   Cancel own eligible confirmed booking before event start.
-   View ticket QR/status.
-   Cannot create/update/delete events, add inventory, or
    validate/check-in tickets.

### Administrator (`admin`)

-   All customer read capabilities.
-   Create/update/soft-delete events.
-   Add inventory.
-   View event-level booking/ticket summary.
-   Cannot alter historical booking price snapshots.
-   Cannot set arbitrary `seatsAvailable` directly.
-   Admin role is provisioned securely outside public registration;
    public registration always creates `user`.

### Event staff / check-in operator

For the first extension, either use a separate `staff` role scoped to an
event or an admin-only check-in screen. Do not let any authenticated
customer redeem tickets. If event-scoped staff permissions are not
implemented, document that only admins can check in tickets.

## 5. UX requirements --- BookMyShow-inspired, not copied

Create an original visual identity and layout inspired by familiar
ticket-booking patterns:

-   Strong home page with location selector (can default to a configured
    city; do not pretend to detect location without permission).
-   Search bar for event name, artist, venue, or category.
-   Category chips: Concerts, Sports, Theatre, Comedy, Workshops,
    Conferences.
-   Event cards with image, title, category, venue, date/time, price,
    and availability.
-   Event detail page with clear event information and booking
    call-to-action.
-   Booking quantity selector with min/max and live total.
-   Clear states: sold out, event started, loading, no results, API
    unavailable.
-   Confirmation screen with booking reference, individual ticket
    references, QR codes if enabled, and email status.
-   My Bookings page with confirmed/cancelled status and cancellation
    eligibility.
-   Admin dashboard for event management and inventory.
-   Ticket check-in page for authorized staff/admin.
-   Mobile-first responsive layout, accessible labels, keyboard support,
    sufficient contrast, and visible focus states.
-   Use original images/assets or properly licensed assets. Do not
    scrape BookMyShow images or copy its logo/brand.

The frontend is not the source of truth. All price, time, availability,
role, and booking checks must be repeated on the backend.

## 6. Data model

Use MongoDB ObjectIds internally. Public references and ticket tokens
must be separate opaque values.

### User

``` ts
{
  _id: ObjectId,
  name: string,
  email: string,              // trimmed + lowercase, unique index
  passwordHash: string,
  role: "user" | "admin" | "staff",
  emailVerifiedAt: Date | null,
  createdAt: Date,
  updatedAt: Date
}
```

Do not allow public registration to set `role`.

### Event

``` ts
{
  _id: ObjectId,
  code: string,               // normalized uppercase, unique index
  slug: string,               // optional unique public URL identifier
  name: string,
  description: string,
  category: string,
  venue: string,
  city: string,
  startsAt: Date,             // UTC
  endsAt: Date | null,
  priceMinor: number,         // integer paise
  totalSeats: number,
  seatsAvailable: number,
  status: "published" | "cancelled" | "draft",
  version: number,            // optimistic concurrency
  deletedAt: Date | null,
  createdAt: Date,
  updatedAt: Date
}
```

Invariant: `0 <= seatsAvailable <= totalSeats`. Do not accept
`seatsAvailable` from generic update requests.

### Booking

``` ts
{
  _id: ObjectId,
  publicReference: string,    // random opaque reference, unique
  userId: ObjectId,
  eventId: ObjectId,
  tickets: number,
  unitPriceMinor: number,     // price snapshot
  totalPriceMinor: number,
  status: "confirmed" | "cancelled",
  bookedAt: Date,
  cancelledAt: Date | null,
  idempotencyKey: string,
  requestFingerprint: string
}
```

Unique index: `{ userId: 1, idempotencyKey: 1 }` for the selected
booking operation scope. Decide whether event ID is also part of the key
scope and implement it consistently. Same key with a different request
fingerprint returns 409.

### Ticket (if per-ticket QR is implemented)

``` ts
{
  _id: ObjectId,
  publicReference: string,    // unique human-readable reference
  bookingId: ObjectId,
  eventId: ObjectId,
  tokenHash: string,           // hash of opaque random QR bearer token
  status: "issued" | "used" | "cancelled",
  issuedAt: Date,
  usedAt: Date | null,
  usedBy: ObjectId | null
}
```

Create one ticket record per purchased ticket. If a booking contains 3
tickets, create 3 ticket references and 3 independent QR payloads. QR
tokens must be unguessable. Do not store raw token values in logs.

### Email OTP

``` ts
{
  _id: ObjectId,
  userId: ObjectId,
  codeHash: string,
  expiresAt: Date,             // TTL index for cleanup
  attempts: number,
  consumedAt: Date | null,
  createdAt: Date
}
```

Only hashed OTPs are stored. TTL cleanup is not the security check;
every verification must explicitly compare `expiresAt > now` and
`consumedAt == null`.

### Payment (only if a provider test integration is approved later)

``` ts
{
  _id: ObjectId,
  bookingId: ObjectId,
  provider: string,
  providerOrderId: string,
  providerPaymentId: string | null,
  amountMinor: number,
  currency: "INR",
  status: "created" | "authorized" | "captured" | "failed" | "refunded",
  createdAt: Date,
  updatedAt: Date
}
```

Payment records must be driven by verified provider responses/webhooks,
not a browser redirect. This model is not a requirement for Release 1's
simulated payment.

## 7. API contract

Prefix all routes with `/api`. Use one consistent error response:

``` json
{
  "error": {
    "code": "EVENT_SOLD_OUT",
    "message": "Not enough tickets are available.",
    "requestId": "..."
  }
}
```

### Authentication

  ---------------------------------------------------------------------------------------
  Method            Endpoint                          Access            Purpose
  ----------------- --------------------------------- ----------------- -----------------
  POST              `/api/auth/register`              Public            Create user, send
                                                                        verification OTP

  POST              `/api/auth/verify-email`          Public            Verify email
                                                                        using OTP

  POST              `/api/auth/resend-verification`   Public            Resend OTP
                                                                        subject to
                                                                        cooldown/limits

  POST              `/api/auth/login`                 Public            Authenticate
                                                                        verified user and
                                                                        issue token

  GET               `/api/auth/me`                    Authenticated     Return safe
                                                                        current-user
                                                                        profile
  ---------------------------------------------------------------------------------------

If OTP is deferred, preserve a development/test adapter and explicitly
document the limitation. Do not silently mark all production emails
verified.

### Events

  -----------------------------------------------------------------------------------
  Method            Endpoint                      Access            Purpose
  ----------------- ----------------------------- ----------------- -----------------
  GET               `/api/events`                 Public            Upcoming events,
                                                                    pagination

  GET               `/api/events/search`          Public            Search and
                                                                    filters

  GET               `/api/events/:id`             Public            Event detail

  POST              `/api/events`                 Admin             Create event

  PUT               `/api/events/:id`             Admin             Update allowed
                                                                    fields with
                                                                    version

  DELETE            `/api/events/:id`             Admin             Soft-delete or
                                                                    reject if
                                                                    bookings exist

  POST              `/api/events/:id/add-seats`   Admin             Add inventory
                                                                    atomically
  -----------------------------------------------------------------------------------

Register `/api/events/search` before `/api/events/:id` if route matching
could conflict.

### Bookings and tickets

  ------------------------------------------------------------------------------------
  Method            Endpoint                     Access            Purpose
  ----------------- ---------------------------- ----------------- -------------------
  POST              `/api/events/:id/book`       User              Create booking;
                                                                   requires
                                                                   `Idempotency-Key`

  GET               `/api/bookings/me`           User              List own bookings

  GET               `/api/bookings/:id`          Owner/admin       Booking detail

  POST              `/api/bookings/:id/cancel`   Owner             Cancel eligible
                                                                   booking

  GET               `/api/tickets/:reference`    Owner/admin       Ticket details,
                                                                   safe fields only

  POST              `/api/tickets/validate`      Staff/admin       Validate and redeem
                                                                   one ticket
                                                                   atomically
  ------------------------------------------------------------------------------------

Do not expose ticket bearer token hashes in API responses.

## 8. Core business rules and invariants

These are non-negotiable:

1.  Event code is unique, case-normalized, and enforced by a database
    unique index.
2.  Email is trimmed/lowercased and unique.
3.  Ticket quantity is an integer, minimum 1, maximum 10 per booking
    (configurable).
4.  Booking is rejected if event is deleted/cancelled/started or has
    insufficient inventory.
5.  Event start-time comparisons use UTC and an injected server clock.
6.  Inventory never becomes negative.
7.  Booking and inventory decrement commit together or roll back
    together.
8.  Same idempotency key and same request return the same booking.
9.  Same idempotency key with different payload returns 409.
10. Concurrent requests cannot oversell inventory.
11. Booking price is calculated by the server and stored as an immutable
    snapshot in integer paise.
12. Cancellation is allowed only for the owner, before event start, and
    only once.
13. Cancellation and inventory restoration commit together.
14. Ticket records are created once per purchased ticket if QR tickets
    are enabled.
15. A ticket can be redeemed once; subsequent scans are rejected.
16. Cancelled bookings/tickets cannot be redeemed.
17. Admin authorization is enforced on the API.
18. Public registration cannot create an admin/staff user.
19. OTP is short-lived, rate-limited, one-time, and stored only as a
    hash.
20. Secrets and sensitive authentication/payment values never appear in
    logs or repository history.

## 9. Critical implementation designs

### 9.1 Atomic booking and oversell protection

Do not do this:

1.  Read event.
2.  Check seats in application memory.
3.  Later decrement seats.

That is a race condition.

Use a conditional atomic update inside a MongoDB transaction:

``` ts
const event = await EventModel.findOneAndUpdate(
  {
    _id: eventId,
    status: "published",
    deletedAt: null,
    startsAt: { $gt: now },
    seatsAvailable: { $gte: requestedTickets }
  },
  {
    $inc: { seatsAvailable: -requestedTickets }
  },
  { new: true, session }
);
```

If no event is returned, perform a read only to determine the
appropriate error message. The read must not be used to decide whether
to decrement.

Within the same transaction: - Reserve/decrement inventory. - Create
booking with current server price snapshot. - Create per-ticket records
if enabled. - Persist idempotency result. - Commit.

If any write fails, abort the transaction and inventory remains
unchanged. Test this against a replica set. MongoDB standalone instances
do not support multi-document transactions.

### 9.2 Idempotency

Client sends a UUID in `Idempotency-Key` for one logical attempt.

Backend: 1. Authenticate user. 2. Validate request. 3. Canonicalize the
request and compute a stable fingerprint. 4. Check for an existing
idempotency record in the correct user/operation scope. 5. If same key +
same fingerprint exists, return the original booking result. 6. If same
key + different fingerprint exists, return 409. 7. If no record exists,
perform the booking transaction and persist the key/fingerprint/result.
8. Handle concurrent unique-index conflicts by loading the winning
record and applying the same fingerprint comparison.

A naive pre-check followed by insert is not enough because two requests
can race. The unique index and transaction are mandatory.

### 9.3 Cancellation

Inside a transaction: - Match booking by booking ID, owner ID, and
`status: "confirmed"`. - Confirm event has not started. - Atomically
transition booking to cancelled. - Restore inventory once. - Mark any
issued tickets cancelled. - Commit.

A second or concurrent cancellation must not restore inventory again.

### 9.4 Ticket QR validation

-   Generate a cryptographically secure random token per ticket.
-   Store a hash of the token; QR contains the raw opaque token or a
    signed validation URL.
-   Authenticated staff/admin submits token to validation endpoint.
-   Hash/verify token and check event association/status.
-   Atomically update ticket only where status is `issued` to `used`.
-   Return `VALID`, `ALREADY_USED`, `CANCELLED`, `INVALID`, or
    `WRONG_EVENT` without exposing sensitive data.
-   Do not rely on frontend-only QR checks.

### 9.5 Email verification OTP

-   Generate 6 digits using a cryptographic random generator.
-   Hash before storing.
-   Expiry: 10 minutes.
-   Max verification attempts: 5.
-   Resend cooldown: 60 seconds.
-   Rate limit by IP and account/email.
-   Consume the OTP exactly once.
-   Send only through an injected `EmailService`.
-   Development adapter can print to console or use a safe test inbox.
    Production uses a configured provider; do not commit SMTP
    credentials.
-   Never send the OTP back in an API response in production.
-   Do not ask for bank/UPI OTP. That is outside our system.

### 9.6 Payment decision

Release 1 should not collect real money. Use a clearly labelled
simulated payment/booking confirmation. The assessment does not require
a payment gateway. If later integrating Razorpay, use test mode,
server-created orders, signature verification, webhook idempotency, and
provider-controlled authentication. Never treat a frontend success page
as proof of payment. Never handle card PIN, CVV, UPI PIN, or bank OTP
directly.

## 10. Test plan --- write tests before implementation

Use TDD: Red -\> Green -\> Refactor. Each acceptance criterion should
have a test. Keep test names readable and focused.

### Authentication and security

-   Register with valid input creates an unverified user.
-   Email is trimmed/lowercased.
-   Duplicate email with different case/spacing returns 409.
-   Public registration body containing `role: "admin"` cannot elevate
    privileges.
-   Weak/invalid password is rejected.
-   Password hash is stored; plaintext password is never returned.
-   Wrong password and unknown email return the same generic 401.
-   Invalid, expired, malformed, or wrong-signature JWT returns 401.
-   User calling admin route gets 403.
-   OTP is not returned in production response/log.
-   Wrong OTP increments attempts; maximum attempts blocks verification.
-   Expired OTP fails.
-   OTP cannot be reused after success.
-   Resend cooldown and rate limits work.
-   Unverified user cannot book if verification is required.

### Event management

-   Create valid event.
-   Duplicate event code returns 409, including concurrent create.
-   Event code normalization works.
-   Invalid price, negative seats, malformed date rejected.
-   Event cannot start in the past at creation (unless product
    explicitly allows draft/past records).
-   Update own event code succeeds.
-   Updating to another event's code returns 409 and leaves original
    unchanged.
-   Cannot lower total capacity below sold tickets.
-   `seatsAvailable` in generic PUT is rejected/ignored and never
    overwritten.
-   Add-seats increases total and available inventory atomically.
-   Deleted/cancelled events are excluded from public list/search.
-   Search/filter combinations use AND semantics.
-   Search input cannot inject Mongo operators or cause regex
    denial-of-service.
-   Pagination limits are capped.

### Booking and idempotency

-   Unauthenticated booking returns 401.
-   Quantity 0, negative, decimal, missing, string, or above max returns
    400.
-   Exactly remaining inventory succeeds and leaves zero.
-   More than remaining inventory returns 409 and does not change seats.
-   Started/cancelled/deleted event cannot be booked.
-   Price is calculated by server in integer paise.
-   Booking stores price snapshot.
-   Price update after booking does not change historical booking total.
-   Same key + same body returns same booking and does not decrement
    twice.
-   Same key + different body returns 409.
-   Two concurrent requests with same key create one booking.
-   Concurrent requests with different keys cannot oversell.
-   Booking insert failure rolls back seat decrement.
-   Inventory invariant holds after each concurrency test.
-   50 parallel users competing for 10 seats: exactly 10 tickets
    succeed; 40 fail; seats finish at zero.

### Cancellation

-   Owner can cancel before event start.
-   Non-owner cannot cancel another user's booking.
-   Cannot cancel after event start.
-   Cannot cancel twice.
-   Two simultaneous cancellations restore seats exactly once.
-   Cancelled ticket cannot be validated.
-   Cancellation and inventory restoration are atomic.

### Ticket validation

-   Valid ticket is accepted once.
-   Second scan returns already used.
-   Random/invalid token is rejected.
-   Ticket for another event is rejected.
-   Cancelled booking/ticket is rejected.
-   Customer cannot access staff validation endpoint.
-   Concurrent scans of one ticket produce exactly one successful
    redemption.

### Frontend and end-to-end

-   Register/login/verify flows.
-   Event list loading/error/empty states.
-   Search and filter interactions.
-   Booking quantity and total price display.
-   Sold-out and started events disable booking.
-   Duplicate click/retry reuses the same idempotency key for the same
    attempt.
-   Booking confirmation and ticket display.
-   Booking cancellation state refreshes correctly.
-   Admin-only controls are hidden for users, while API remains
    protected.
-   QR check-in success/already-used states if implemented.
-   Mobile viewport around 375px is usable.

### Test quality rules

-   No real emails, real payments, or external APIs in automated tests.
-   Use a fake mail adapter and deterministic clock.
-   Use a replica-set MongoDB test instance for transaction/concurrency
    tests.
-   Do not use arbitrary sleeps to "fix" flaky concurrency tests.
-   Run the concurrency suite repeatedly and record actual results.
-   Report actual coverage; never invent a percentage.

## 11. Milestones and work order

### Milestone 0 --- repository and baseline

-   Confirm repository is empty or inspect existing files before
    scaffolding.
-   Create root docs and `.gitignore`.
-   Create frontend/backend workspace.
-   Configure TypeScript, formatter, lint, test runner.
-   Add a health endpoint and one smoke test.
-   Create first meaningful commits.

Exit criteria: clean install, lint, type-check, tests, and build work
locally.

### Milestone 1 --- database and auth

-   Environment parsing with Zod and fail-fast startup.
-   Mongo connection.
-   Models and indexes.
-   Register/login/JWT/role middleware.
-   Email verification adapter and OTP tests.

Exit criteria: auth tests pass; no secrets exposed; admin role cannot be
self-assigned.

### Milestone 2 --- events

-   Event create/update/delete/add-seats.
-   Unique event code index.
-   Public list/search/filter/pagination.
-   Optimistic version check and capacity rules.

Exit criteria: event tests pass, including duplicate code and concurrent
uniqueness.

### Milestone 3 --- booking correctness

-   Domain tests for booking rules.
-   Atomic conditional inventory update.
-   Transaction booking creation.
-   Idempotency keys and request fingerprint.
-   Price snapshot.
-   Concurrency tests.

Exit criteria: no overselling; duplicate retries do not double-book;
transaction rollback verified.

### Milestone 4 --- cancellation and ticketing

-   Atomic cancellation and seat restoration.
-   Unique public booking reference.
-   Per-ticket token/QR generation if time allows.
-   Atomic one-time check-in.

Exit criteria: double cancellation and duplicate ticket scan tests pass.

### Milestone 5 --- frontend

-   Original BookMyShow-inspired discovery experience.
-   Auth pages.
-   Event detail and booking modal.
-   My Bookings.
-   Admin screens.
-   Confirmation and ticket QR display.
-   Responsive and accessible states.

Exit criteria: critical customer/admin journeys work end-to-end against
local API.

### Milestone 6 --- CI and first deployment

-   GitHub Actions install/lint/typecheck/test/build workflow.
-   MongoDB test service/replica-set strategy for integration tests.
-   Deploy backend to Render and frontend to Vercel.
-   Configure environment variables in provider dashboards.
-   Health check, CORS, allowed frontend origin, API base URL.
-   Verify deployed registration/verification, browsing, booking,
    cancellation, and logs.
-   Enable deploy only after CI checks pass.

Exit criteria: deployed app works with production-like config and no
committed secrets.

### Milestone 7 --- submission hardening

-   README setup and architecture.
-   Screenshots.
-   Test report with real output.
-   AI usage disclosure.
-   Full AI conversation history in `prompts/` as required by
    assessment.
-   Verify public repository and submission form.
-   Final clean clone/build/test verification.

## 12. Git workflow and commit examples

Use Conventional Commits and small, reviewable commits.

Example TDD sequence:

``` text
test: add failing test for duplicate event code
feat: enforce unique event code constraint
refactor: centralize duplicate key error mapping

test: cover overselling under concurrent booking
feat: reserve event inventory atomically
refactor: isolate inventory reservation repository

test: ensure repeated booking request is idempotent
feat: persist booking idempotency records
fix: return conflict when idempotency payload differs
```

For each feature: 1. Create branch, e.g. `feat/idempotent-booking`. 2.
Add failing test and run it. 3. Commit test (red) when practical. 4.
Implement smallest behaviour. 5. Run focused tests, then full suite. 6.
Refactor and re-run tests. 7. Commit green/refactor. 8. Push branch and
open PR if practical. 9. Merge only after CI passes.

Do not generate artificial commits to hit a commit count. Do not create
empty commits. Do not commit a failing state to `main`. Add the
assessment-required AI co-author trailer only to commits where AI
materially contributed, using the correct actual identity.

## 13. CI/CD plan

### Pull request / push CI

GitHub Actions should run:

-   `npm ci` (or workspace equivalent).
-   Formatter check.
-   ESLint.
-   TypeScript type-check.
-   Unit tests.
-   Integration/concurrency tests using a replica-set test database.
-   Frontend production build.
-   Backend build.
-   Optional coverage report.

CI must not require production secrets or send real emails.

### Deployment approach

Recommended: - Vercel: React/Vite frontend. - Render: Express API. -
MongoDB Atlas: persistent database.

Sequence: 1. Get the app running locally with `.env.example`. 2. Create
a dedicated test/staging database and a separate production
database/user. 3. Deploy backend manually once; configure health check
and secrets. 4. Deploy frontend and set its public API base URL. 5.
Verify CORS and all critical flows. 6. Add GitHub Actions CI. 7.
Configure Render auto-deploy to wait for CI checks to pass. 8. Connect
Vercel to GitHub for preview and production deployments, or use GitHub
Actions if a controlled deployment pipeline is needed. 9. Test rollback
by reverting a safe change.

Do not enable automatic production deployment before tests/build are
stable. Vercel's native Git integration and Render's Git integration can
already deploy on pushes; GitHub Actions should first act as the quality
gate. Avoid duplicate deployment pipelines that race each other.

### Environment variables

Example names only; actual values must be set locally or in hosting
dashboards:

``` dotenv
NODE_ENV=development
PORT=4000
MONGODB_URI=
JWT_ACCESS_SECRET=
JWT_ACCESS_TTL=15m
FRONTEND_ORIGIN=http://localhost:5173
APP_BASE_URL=http://localhost:5173
EMAIL_PROVIDER=console
EMAIL_FROM=
EMAIL_API_KEY=
OTP_TTL_MINUTES=10
OTP_MAX_ATTEMPTS=5
OTP_RESEND_COOLDOWN_SECONDS=60
MAX_TICKETS_PER_BOOKING=10
```

Add provider-specific variables only when that provider is selected.
Payment credentials are intentionally absent from Release 1.

## 14. Deployment and account setup checklist

### GitHub

-   Repository: `bhavanisankardavuluri10/incubyte-event-ticket-booking`.
-   Keep repository public if required by assessment.
-   Protect `main` if available: require CI checks before merge.
-   Enable Dependabot alerts/security updates if available.
-   Never put cloud credentials in repository variables that are exposed
    to client builds.

### MongoDB Atlas

-   Create a dedicated project and cluster.
-   Create a database user with least privilege.
-   Restrict network access; do not leave `0.0.0.0/0` open permanently
    unless the deployment/network constraint requires it and the risk is
    consciously accepted.
-   Use a separate database/user for tests/staging and production.
-   Keep connection string private.
-   Confirm transaction support by testing against the selected
    replica-set cluster.
-   Do not commit the connection string.

### Render

-   Create a Web Service from the GitHub repository.
-   Set root directory to `backend` if the backend is independently
    packaged, or use correct monorepo build/start commands.
-   Configure environment variables in Render dashboard.
-   Add `/health` health check.
-   Set CORS frontend origin.
-   Confirm logs contain request IDs but no secrets.
-   Be aware free instances may sleep and have cold-start latency; do
    not describe them as always-on production infrastructure.

### Vercel

-   Import the same GitHub repository.
-   Set root directory to `frontend`.
-   Configure build command/output if auto-detection does not work.
-   Set public frontend API base URL to the Render API URL.
-   Verify preview vs production environment variables.
-   Confirm production branch is `main`.

### GitHub Actions secrets

Only add secrets if a workflow actually needs them. Examples: -
`RENDER_DEPLOY_HOOK_URL` (secret) - `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
`VERCEL_PROJECT_ID` only if using Actions-driven Vercel deploys.

Prefer provider-native Git integration initially. Render supports
waiting for CI checks before auto-deploy; Vercel provides Git-based
preview and production deployments. Do not maintain both provider-native
and Actions deployment for the same target unless deliberately
configured.

## 15. README and submission deliverables

README must include:

-   Project purpose and feature summary.
-   Architecture diagram.
-   Tech stack and design decisions.
-   Local prerequisites and setup.
-   `.env.example` instructions.
-   Backend/frontend commands.
-   API documentation link or OpenAPI instructions.
-   Database/index/transaction notes.
-   Test commands and actual test report.
-   Screenshots.
-   Deployment links and limitations.
-   Security notes and known limitations.
-   `My AI Usage` section: tools used, how AI was used, how generated
    code was reviewed/tested, what decisions remained human-owned.
-   Explicit statement that payment is simulated / no live payment
    processing, unless a verified provider test integration is
    implemented.
-   OTP/email delivery status and provider limitations.
-   QR ticket validation status.
-   Future work.

Assessment-specific: - Preserve complete AI conversation history in
`prompts/` as-is, following assessment rules. - Include AI co-author
trailers where required and truthful. - Do not claim TDD if the
commit/test history does not show it. - Include real screenshots and
actual test output. - Verify final repository link and submission form
before the deadline.

## 16. Risk register

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Two-day deadline                    Build correctness first; defer
                                      payments, advanced staff roles, and
                                      polish

  Mongo transactions unavailable in   Use replica-set test setup and
  local test DB                       verify before relying on
                                      transactions

  SMTP blocked by host                Use HTTPS email provider adapter;
                                      retain local test mail adapter

  AI produces plausible incorrect     Tests-first, type-check, code
  code                                review, inspect every diff

  Duplicate requests race             Unique index, transaction,
                                      fingerprint, concurrency test

  Inventory oversold                  Conditional atomic update,
                                      transaction, parallel booking test

  QR screenshot replay                One-time server-side redemption
                                      state

  Secrets leak                        `.env` ignored, secret scanning,
                                      rotate any exposed key immediately

  Deployment works but CI bypassed    Enable deploy-after-CI / required
                                      checks

  Scope creep                         Keep Release 1 narrow and mark
                                      extensions explicitly
  -----------------------------------------------------------------------

## 17. Final acceptance checklist

-   [ ] Fresh clone installs from lockfiles.
-   [ ] `.env.example` is complete and contains no real values.
-   [ ] Backend and frontend build.
-   [ ] Lint and type-check pass.
-   [ ] Auth and role tests pass.
-   [ ] Unique email/event code constraints pass.
-   [ ] OTP expiry/attempt/reuse tests pass if OTP is enabled.
-   [ ] Atomic booking and transaction rollback tests pass.
-   [ ] Idempotency same-key retry and changed-payload tests pass.
-   [ ] Concurrent booking cannot oversell.
-   [ ] Cancellation restores inventory once.
-   [ ] Ticket QR validation is one-time if implemented.
-   [ ] No secrets in Git history.
-   [ ] GitHub Actions CI passes.
-   [ ] Deployed frontend can reach deployed API.
-   [ ] CORS, health check, and production environment variables
    verified.
-   [ ] README, screenshots, actual test report, and AI usage are
    complete.
-   [ ] Prompt/conversation history is preserved as required.
-   [ ] Final submission is completed before deadline.

------------------------------------------------------------------------

## 18. First implementation task

Do not ask the agent to build the whole app immediately.

First ask it to: 1. Inspect the empty repository and current Git state.
2. Read `AI_CODING_STANDARDS.md` and this SOP. 3. Confirm the stack and
identify unresolved assumptions. 4. Propose a minimal monorepo scaffold
and exact commands. 5. Create only the scaffold, config, health
endpoint, and smoke tests. 6. Run lint, type-check, tests, and builds.
7. Show the diff and wait for owner review before the first
push/deployment.

Then proceed milestone by milestone using TDD.
