# AI Coding Standards & Repository Rules

**Repository:** `bhavanisankardavuluri10/incubyte-event-ticket-booking`\
**Purpose:** Binding engineering rules for GitHub Copilot, VS Code
agents, and human contributors.

> These rules are mandatory. Do not generate a large application in one
> pass. Work in small, testable increments. The human owner makes final
> decisions and reviews every change.

## 1. Mission and engineering principles

Build a production-minded event ticket booking platform inspired by the
customer experience and operational care of BookMyShow. This is an
original implementation, not a copy of BookMyShow's proprietary code,
branding, assets, or internal architecture.

Priorities, in order:

1.  Correctness of bookings, inventory, cancellations, and ticket
    validation.
2.  Security and privacy.
3.  Automated tests and visible Test-Driven Development (TDD).
4.  Maintainability, clear boundaries, and understandable code.
5.  Accessible, responsive, polished user experience.
6.  Deployment, observability, and documentation.

Do not claim the system is production-ready merely because it runs or is
deployed. Document what is implemented, tested, and still limited.

## 2. Mandatory agent behaviour

Before changing code, the agent MUST:

1.  Read this file and `PROJECT_BUILD_SOP.md` completely.
2.  Inspect the current repository, `git status`, current branch,
    existing files, and recent commits.
3.  Identify the current milestone and the smallest next task.
4.  State the proposed files to create/change and the tests to add.
5.  Ask before destructive operations, dependency replacement, database
    resets, history rewrites, force pushes, or changing an agreed
    architectural decision.
6.  Never overwrite user work or discard uncommitted changes.
7.  Never fabricate test output, deployment status, credentials, URLs,
    coverage, or successful commits.
8.  Never claim a feature is complete until its acceptance criteria and
    tests pass.
9.  Stop and report blockers instead of silently weakening requirements.
10. Keep a concise implementation log in the final response: changed
    files, tests run, result, commit created (if any), and next task.

The agent may execute safe local commands after explaining them. It must
not create cloud resources, incur charges, send real emails, make real
payments, or change account settings without explicit user approval.

## 3. Agreed technology baseline

Use this stack unless the owner explicitly approves a change:

-   Frontend: React, Vite, TypeScript, Tailwind CSS.
-   Backend: Node.js, TypeScript, Express.
-   Database: MongoDB Atlas, Mongoose.
-   Request validation: Zod.
-   Authentication: bcrypt or Argon2id password hashing; JWT access
    tokens.
-   Backend tests: Vitest or Jest, Supertest, and
    `mongodb-memory-server` where suitable.
-   Frontend tests: Vitest and React Testing Library.
-   End-to-end tests: Playwright for critical flows if time permits.
-   API documentation: OpenAPI/Swagger.
-   CI: GitHub Actions.
-   Frontend hosting: Vercel.
-   API hosting: Render.
-   Email: an `EmailService` abstraction; local/test mail adapter and a
    production HTTPS email API adapter. Nodemailer may be used for local
    SMTP/dev delivery. Do not assume SMTP works from every cloud host.
-   QR generation: a maintained QR library; ticket tokens must be
    cryptographically random or signed and must not expose sequential
    database IDs as secrets.

Do not switch frameworks, databases, test runners, or package managers
without a written decision and owner approval. Use npm consistently
unless the repository already establishes another package manager.

## 4. Architecture and code boundaries

Use a modular monolith. Do not introduce microservices, message brokers,
Kubernetes, Redis, or event sourcing for this assessment unless a
measured requirement justifies them.

Backend request flow:

`route -> authentication/authorization -> request validation -> controller -> service/domain logic -> repository -> MongoDB`

Rules:

-   Routes define HTTP paths and middleware only.
-   Controllers translate HTTP requests/responses. They must not contain
    business rules or complex database logic.
-   Services own business rules and transaction orchestration.
-   Repositories encapsulate persistence queries.
-   Schemas validate untrusted input at the API boundary.
-   Models define persistence shape and indexes; do not rely on Mongoose
    validation alone for concurrency invariants.
-   Shared errors use stable machine-readable codes and a single
    response format.
-   Keep `app.ts` testable and free of `listen()`. `server.ts` owns
    startup and database connection.
-   Inject clock, mailer, and other external dependencies where this
    makes tests deterministic.

Suggested layout:

``` text
.
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── events/
│   │   │   ├── bookings/
│   │   │   ├── tickets/
│   │   │   └── admin/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── pages/
│   │   └── types/
│   └── tests/
├── backend/
│   ├── src/
│   │   ├── app.ts
│   │   ├── server.ts
│   │   ├── config/
│   │   ├── clock/
│   │   ├── db/
│   │   ├── errors/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── events/
│   │   │   ├── bookings/
│   │   │   ├── tickets/
│   │   │   └── payments/
│   │   └── services/
│   └── tests/
│       ├── unit/
│       ├── integration/
│       └── concurrency/
├── docs/
├── prompts/
├── screenshots/
├── .github/workflows/
├── .gitignore
├── .env.example
├── README.md
├── AI_CODING_STANDARDS.md
└── PROJECT_BUILD_SOP.md
```

Adjust only when the repository's actual scaffold requires it. Do not
create empty folders without a near-term use.

## 5. TypeScript and code quality

-   Enable `strict: true`; do not turn strict checks off to make code
    compile.
-   Avoid `any`. Prefer explicit types, `unknown` plus narrowing,
    discriminated unions, and inferred Zod types.
-   Avoid non-null assertions (`!`) unless the invariant is explicit and
    documented.
-   Use `async/await`; handle rejected promises.
-   No unhandled promise rejections, swallowed errors, empty catch
    blocks, or `console.log` debugging in committed production code.
-   Use descriptive names. Boolean names should read as predicates
    (`isVerified`, `canCancel`).
-   Keep functions focused. Extract logic when it improves clarity, not
    merely to create many tiny files.
-   Avoid god classes, god components, duplicated business rules, hidden
    global state, and circular imports.
-   Use `const` by default; use `let` only when reassignment is
    required.
-   Prefer immutable data transformations.
-   Keep comments for reasoning, invariants, and non-obvious trade-offs;
    do not narrate obvious code.
-   No dead code, commented-out implementations, placeholder TODOs
    presented as completed features, or unused dependencies.
-   Do not add a dependency for trivial functionality. Check
    maintenance, license, security, and bundle impact before adding one.
-   Run formatter, linter, type-check, and relevant tests before
    declaring a task done.

## 6. Naming and formatting conventions

-   Files and folders: `kebab-case` where practical; React components:
    `PascalCase.tsx`.
-   Variables/functions: `camelCase`; types/interfaces/enums:
    `PascalCase`; constants: `UPPER_SNAKE_CASE` for true module-level
    constants.
-   Mongo collections/models: consistent singular model names and plural
    collection names.
-   API paths: plural resource nouns, lowercase, and version
    consistently if versioning is introduced.
-   Use ISO 8601 timestamps. Store dates as UTC; display in the user's
    locale/timezone (default UI display: Asia/Kolkata).
-   Currency is stored as integer paise, never floating-point rupees.
-   Use one quote/semicolon/indentation style enforced by the formatter.
    Do not manually fight the configured formatter.

## 7. API contract and error handling

All API errors use one predictable JSON shape:

``` json
{
  "error": {
    "code": "STABLE_MACHINE_CODE",
    "message": "Human-readable explanation",
    "requestId": "correlation-id"
  }
}
```

-   Never return stack traces, database errors, password hashes, OTP
    hashes, secrets, or internal implementation details to clients.
-   Validate route parameters, query strings, headers, and request
    bodies.
-   Reject malformed JSON with 400.
-   Invalid ObjectIds must return a controlled 400 or 404, never a 500.
-   Unknown routes return JSON 404.
-   Use correct status codes: 201 create, 200 read/update/action, 204
    delete when no body, 400 invalid input, 401 unauthenticated, 403
    forbidden, 404 absent/not visible, 409 state conflict/duplicate, 422
    business rule violation, 429 rate limit, 500 unexpected server
    error, 503 unavailable dependency.
-   Do not leak whether an account exists during login.
-   Add request IDs and structured logs. Do not log passwords, bearer
    tokens, OTP values, full payment payloads, or raw idempotency
    secrets.

## 8. Security rules

-   Secrets are environment variables or managed host secrets; never
    commit them.
-   `.env`, `.env.*` (except `.env.example`), credentials, certificates,
    private keys, database dumps, and local logs must be ignored by Git.
-   `.env.example` contains names and safe placeholders only.
-   Never put MongoDB URI, JWT secret, email credentials, payment keys,
    or provider webhook secrets in frontend variables. Frontend build
    variables are public.
-   Normalize email addresses (trim and lowercase) before lookup and
    persistence.
-   Hash passwords using bcrypt with an appropriate work factor or
    Argon2id. Never encrypt or store plaintext passwords.
-   Registration must never accept a client-supplied `role: "admin"`.
-   Protect admin routes on the server, not only by hiding UI controls.
-   JWT verification must check signature, expiry, and expected claims.
    Use a strong secret and short-lived access token.
-   Apply rate limits to login, registration, OTP send/verify, and
    sensitive endpoints.
-   Use strict CORS allowlists, Helmet/security headers, request body
    size limits, and safe input validation.
-   Avoid NoSQL injection: never pass raw request objects directly into
    Mongo query filters or updates.
-   Use projection/DTOs so internal fields are not serialized
    accidentally.
-   Keep dependencies updated; run `npm audit` and review advisories. Do
    not blindly apply breaking fixes.
-   For production, prefer secure, HttpOnly, SameSite cookies for
    refresh/session credentials where the chosen architecture supports
    them. If using localStorage for this assessment, document the XSS
    trade-off and keep access tokens short-lived.
-   Never ask the user to paste secrets into chat or commit them to a
    prompt file.

## 9. Database integrity and concurrency

The database is the final authority for uniqueness and concurrent state
transitions.

-   Create and verify unique indexes for normalized user email, event
    code, and idempotency scope.
-   Do not rely on "check first, then insert" for uniqueness. Catch
    duplicate-key errors and map them to 409.
-   Do not implement inventory as read-then-write. Use a conditional
    atomic update with `seatsAvailable >= requestedTickets`.
-   Booking creation and inventory decrement must be in one MongoDB
    transaction. Test on a replica set (Atlas or a replica-set test
    instance).
-   If the transaction cannot be supported, stop and propose a
    documented compensating design. Do not silently ship a non-atomic
    two-write flow.
-   Cancellation must atomically transition only
    `confirmed -> cancelled` and restore inventory exactly once, inside
    a transaction.
-   Never accept `seatsAvailable` from an ordinary event update payload.
-   Preserve booking price snapshots even if an admin later changes
    event price.
-   Use integer paise for all money calculations.
-   Enforce `0 <= seatsAvailable <= totalSeats`.
-   Use optimistic concurrency/version checks for admin edits that can
    overwrite concurrent changes.
-   Soft-delete events or block deletion where bookings exist; follow
    the product decision in the SOP.

## 10. Idempotency and unique ticket references

Booking requests must support an `Idempotency-Key` header.

-   The client creates a cryptographically random UUID for one logical
    booking attempt and reuses it for retries of that attempt.
-   Scope keys to the authenticated user and operation/resource.
-   Persist the key, a canonical request fingerprint, and the resulting
    booking reference/response.
-   Enforce a unique compound index for the chosen scope.
-   Same key + same request: return the original result; do not
    decrement inventory again.
-   Same key + different request body: return 409
    `IDEMPOTENCY_KEY_REUSED`.
-   Concurrent requests with the same key must result in one booking.
-   Different keys are different attempts and still obey atomic
    inventory constraints.
-   Define retention/expiry policy. Do not delete keys while a retry
    could still reasonably arrive.
-   Generate public booking references using a cryptographically secure
    random source. Do not use predictable counters as security tokens.

## 11. Email OTP and ticket QR security

Email verification:

-   OTP is for proving control of the email address, not for processing
    a card/UPI payment.
-   Generate a cryptographically secure 6-digit code.
-   Store only a salted/secure hash of the OTP, with expiry (e.g. 10
    minutes), attempt limit (e.g. 5), resend cooldown (e.g. 60 seconds),
    and rate limits.
-   Compare securely; invalidate after successful use; do not log or
    return the OTP in production.
-   Do not allow an unverified account to book if email verification is
    a chosen business rule.
-   Provide an injectable mail interface. Local development can use a
    safe test inbox/console adapter; production should use a reliable
    email provider over HTTPS if host SMTP egress is restricted.
-   Booking confirmation email is separate from OTP verification.

Ticket validation:

-   If per-ticket QR is implemented, create one unique ticket
    record/token per ticket quantity.
-   QR payload must contain an opaque random token or signed validation
    URL, not a sequential MongoDB ID or personal data.
-   Store a hash of opaque bearer tokens when feasible; never log the
    raw token.
-   Check-in endpoint requires an authorized event staff/admin role.
-   Validation must atomically change `issued -> used`; a second scan
    returns `ALREADY_USED`.
-   Cancelled bookings invalidate their tickets. A used ticket cannot be
    reused.
-   Do not claim that a QR image alone prevents screenshots/replay.
    Server-side one-time state transition is essential.

## 12. Payment safety

-   Real payment processing is not required by the assessment and is not
    part of the initial release.
-   Never collect, store, or request a user's card PIN, UPI PIN, bank
    OTP, CVV, or banking password.
-   A payment gateway handles payment credentials and any bank/UPI
    authentication on its hosted/SDK flow.
-   Initial release uses an explicitly labelled simulated payment flow
    or a booking-only confirmation; do not represent simulated payment
    as money received.
-   If a gateway is added later, use provider test mode first, verify
    signed webhooks server-side, make webhook processing idempotent,
    persist payment state transitions, and never trust the browser's
    success redirect as proof of payment.
-   Do not add Razorpay/Stripe credentials or a live payment flow
    without explicit owner approval and a separate threat/risk review.

## 13. TDD and test rules

Follow Red -\> Green -\> Refactor for each business behaviour:

1.  Write one focused failing test describing the expected behaviour.
2.  Run it and verify that it fails for the expected reason.
3.  Implement the smallest code to pass.
4.  Run the focused test and full relevant suite.
5.  Refactor without changing behaviour.
6.  Run tests, type-check, and lint again.
7.  Commit the red test and green implementation as separate commits
    when practical and required by the assessment's visible TDD trail.

Never write implementation first and retroactively claim TDD. Never
delete or weaken a test just to make a build pass. Tests must assert
outcomes and invariants, not private implementation details.

Required test categories:

-   Unit: validation, money calculations, time rules, domain
    transitions, idempotency fingerprint.
-   Integration: HTTP endpoints, auth, role checks, persistence, unique
    indexes, transactions.
-   Concurrency: simultaneous booking, duplicate idempotency key,
    concurrent cancellation, add-seats vs booking.
-   Security: role escalation attempt, invalid/expired JWT, OTP
    brute-force/expiry, unauthorized ticket validation, input injection.
-   Frontend: loading/error/empty states, disabled booking states, form
    validation, auth flows.
-   E2E: register/verify/login -\> browse -\> book -\> view booking -\>
    cancel; admin create/update/add seats; ticket check-in if
    implemented.

Use a deterministic injected clock for time-dependent tests. Avoid flaky
tests, real email, real payment, external network dependencies, and
sleeps/timeouts where a controlled fake can be used.

## 14. Git and commit policy

-   Keep `main` deployable. Use short-lived feature branches for
    meaningful features when practical.
-   Never commit directly to `main` when a branch/PR workflow is
    configured.
-   Commit only reviewed, tested, coherent changes.
-   Do not commit `.env`, secrets, build output, `node_modules`,
    coverage artifacts, temporary files, or generated local database
    data.
-   Do not amend published commits, force-push, rewrite history, or
    delete branches without owner approval.
-   Use Conventional Commits:
    -   `chore: scaffold monorepo`
    -   `test: add failing test for duplicate event code`
    -   `feat: reject duplicate event codes`
    -   `fix: prevent double cancellation`
    -   `refactor: isolate booking repository`
    -   `docs: document local setup`
    -   `ci: add backend test workflow`
-   Commit messages explain intent, not just file names.
-   Include the AI co-author trailer only when AI materially assisted
    that commit and the assessment requires it. Use the actual
    tool/model identity, never invent one. Example:

``` text
feat: enforce idempotent booking creation

Persist a request fingerprint and return the original booking
when the same authenticated user retries the same request.

Co-authored-by: GitHub Copilot <copilot@users.noreply.github.com>
```

Verify the required trailer identity/address against the assessment
instructions and the tool's supported identity. Do not falsely attribute
work. Preserve full AI conversation history in `prompts/` as required by
the assessment; redact credentials and personal data, but do not
fabricate or edit a transcript while claiming it is verbatim.

## 15. Pull request and review checklist

Before merging:

-   [ ] Requirement and acceptance criteria are clear.
-   [ ] Tests were written before implementation for new behaviour.
-   [ ] Focused tests pass.
-   [ ] Full backend/frontend tests pass.
-   [ ] Type-check and lint pass.
-   [ ] No secret or sensitive data in diff.
-   [ ] Authorization is enforced server-side.
-   [ ] Database constraints and concurrency behaviour are covered.
-   [ ] API errors and docs are updated.
-   [ ] UI has loading, error, empty, and success states.
-   [ ] Accessibility basics are respected (labels, keyboard, contrast,
    semantic controls).
-   [ ] README and environment example are updated.
-   [ ] Agent's claims match actual command output.

## 16. CI and deployment rules

CI must run on pull requests and pushes:

1.  Install dependencies using the lockfile (`npm ci`).
2.  Lint.
3.  Type-check.
4.  Run unit and integration tests.
5.  Build frontend and backend.
6.  Optionally run coverage thresholds after baseline is stable.

Do not deploy if CI fails. Configure Vercel for frontend and Render for
API only after a reproducible local build exists. Store deployment
secrets in provider dashboards/GitHub Actions secrets, never in the
repository. Use separate development/test/production databases and
credentials. Run database index migrations/synchronization deliberately;
do not blindly drop collections or indexes in production.

## 17. Definition of done

A task is done only when:

-   Acceptance criteria are met.
-   Tests prove success and relevant failure cases.
-   Lint and type-check pass.
-   No secrets or unintended files are included.
-   Documentation is updated.
-   The owner can understand the change.
-   The agent reports exact commands and outcomes.
-   A coherent commit exists if the owner approved committing.

A release is not done until a clean checkout can install, configure,
test, build, and run using documented steps.

## 18. Agent response format

For every work unit, report:

``` text
Task:
Decision/assumptions:
Files changed:
Tests added:
Commands executed:
Results:
Security/concurrency considerations:
Commit (SHA + message), if created:
Known limitations:
Next smallest task:
```

**Final instruction:** Build deliberately. Prefer a smaller correct
system over a broad fragile system. Ask the owner when a product or
security decision is ambiguous. Never silently trade correctness for
speed.
