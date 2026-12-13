# CrowdCue — Incubyte Assessment Submission Checklist & AI Development Record

> Project: CrowdCue — Event Ticket Booking System  
> Assessment: Incubyte TDD Kata — Event Ticket Booking System  
> Deadline stated in the assessment planning notes: 13 December 2026, 10:00 PM IST  
> Repository: https://github.com/bhavanisankardavuluri10/incubyte-event-ticket-booking  
> Current branch reported by the workspace: `feat/milestone-2-events`

---

## 1. Purpose of this document

This document consolidates:

1. The requirements stated in the Incubyte assessment PDF.
2. A practical submission checklist for the final repository and ZIP.
3. The engineering approach used while developing CrowdCue with AI-assisted, agentic coding.
4. The key task prompts and instructions used to guide the coding agent.
5. The current verification results and outstanding work.

**Important distinction:** The assessment explicitly requires complete AI chat histories, exported or copied in full and unedited, in the root `prompts/` directory. This document is a consolidated development record and reconstructed prompt index. It is **not** a replacement for complete raw ChatGPT, Antigravity, GitHub Copilot, Gemini, or other tool transcripts. Do not label it as a raw transcript. Add genuine full exports separately, preserving their original contents except for permitted redaction of credentials, personal information, and local file paths.

---

## 2. Assessment requirements — what Incubyte asks for

### 2.1 Backend API

- Build a RESTful backend using one of the allowed stacks:
  - Node.js/TypeScript with Express or NestJS
  - Python with Django/FastAPI
  - Ruby on Rails
- Connect to a persistent database. An in-memory database alone is not sufficient.
- Implement user registration and login.
- Implement token-based authentication, such as JWT.
- Provide the required API capabilities:
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `POST /api/events` — admin only
  - `GET /api/events` — upcoming events
  - `GET /api/events/search` — search by name, venue, category, date range, or price range
  - `PUT /api/events/:id` — admin only
  - `DELETE /api/events/:id` — admin only
  - `POST /api/events/:id/book`
  - `POST /api/events/:id/add-seats` — admin only
  - `GET /api/bookings/me`
  - `POST /api/bookings/:id/cancel`

### 2.2 Required event and booking rules

- Each event has a unique ID and event code, name, venue, category, date/time, ticket price, and available seat count.
- Event codes must be unique. Duplicate create/update requests must return a clear error.
- Ticket quantity must be a whole number of at least one.
- A booking cannot exceed available inventory.
- Invalid booking requests must not change inventory.
- Past or already-started events cannot be booked.
- Each booking stores the user, event, ticket quantity, total price at booking time, booking date/time, and status.
- Only the booking owner can cancel.
- Cancellation is allowed only before the event starts.
- Cancellation marks the booking cancelled and restores the tickets.
- A booking cannot be cancelled twice.

### 2.3 Frontend

The assessment asks for a modern responsive single-page application using HTML5, CSS3, Tailwind, and React.

Required functionality:

- Registration and login forms.
- Homepage/dashboard showing upcoming events.
- Event search and filtering.
- A Book action on each event, allowing ticket quantity selection.
- Disable booking for sold-out or already-started events.
- My Bookings page with eligible cancellation actions.
- Admin UI to create, update, delete events, and add seats.
- Visually appealing, responsive design and good user experience.

### 2.4 Process and engineering expectations

- Test-Driven Development: visible Red-Green-Refactor workflow, especially for backend logic.
- Clean, readable, maintainable code.
- SOLID principles and sensible separation of concerns.
- Meaningful names, comments, and clear project structure.
- Frequent, descriptive Git commits that narrate development.
- AI transparency:
  - Every AI-assisted commit must include an AI co-author trailer.
  - README must contain a detailed section titled **My AI Usage**.
  - Explain tools used, how they were used, and reflection on their impact.
  - Be ready to discuss AI usage during the interview.

### 2.5 Deliverables

- Public Git repository link OR Git bundle link.
- Comprehensive README containing:
  - Project explanation.
  - Detailed local setup/run instructions for backend and frontend.
  - Screenshots of the final application.
  - Mandatory My AI Usage section.
- Test report showing actual test-suite results.
- Root-level `prompts/` folder containing every AI chat session used for the assessment:
  - Export exactly as the tool provides, e.g. Markdown, JSON, JSONL, or TXT.
  - If a tool cannot export, paste a complete copy of each conversation and identify the tool.
  - Do not summarize, edit, or convert the raw history.
  - The assessment warns that summarized or edited history may lead to immediate rejection.
  - Permitted redactions: credentials, personal information, and local file paths.
- Optional bonus: link to deployed live application.

### 2.6 Fresh repository and integrity rules

- Assessment requires a fresh repository for this kata.
- First commit must be dated after the assessment was received.
- Do not reuse or adapt code from earlier Incubyte assessment repositories such as Sweet Shop or Car Dealership.
- Plagiarism is prohibited. The work should be the candidate's own work augmented by modern tools.

### 2.7 Submission methods

**Option A — Public GitHub repository**

Submit the public repository URL.

**Option B — Git bundle**

After committing all work:

```bash
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```

The bundle must verify successfully. A bundle does not include uncommitted work.

---

## 3. CrowdCue project scope and implementation decisions

### Product identity

- Product name: CrowdCue
- Tagline: Find Your Crowd. Book Your Moment.
- Assessment domain: Event Ticket Booking System.

### Stack reported in the project

- Frontend: React, Vite, TypeScript, Tailwind CSS.
- Backend: Node.js, Express, TypeScript.
- Database: MongoDB with Mongoose.
- Validation: Zod.
- Authentication: JWT and bcrypt.
- Testing: Vitest, Supertest, React Testing Library, MongoDB Memory Server / replica-set test setup.
- Email: Nodemailer with Gmail SMTP in the current prototype.
- Deployment configuration: Render Blueprint, Dockerfiles, Docker Compose.
- Monorepo: npm workspaces.

### Important scope boundary

**No payment gateway is being integrated.** Do not add Stripe, Razorpay, PayPal, checkout payment processing, or fake payment-provider integrations. Keep the booking flow within the agreed assessment scope and document payment/refund processing as not implemented if applicable.

### Engineering principles

- Store money as integer paise rather than floating-point rupees.
- Store event timestamps consistently in UTC and display them in India Standard Time where appropriate.
- Use atomic conditional inventory updates to prevent overselling.
- Use database transactions where required to keep inventory and booking records consistent.
- Preserve the price charged at booking time as a snapshot.
- Make cancellation atomic so seats are restored only once.
- Use idempotency where implemented to prevent duplicate bookings from retries.
- Never trust client-side role claims; enforce admin permissions on the backend.
- Never expose passwords, OTP secrets, tokens, or environment credentials.

---

## 4. Agentic development approach used

The intended workflow was not “ask AI to generate the whole application and accept it.” The coding agent was directed to work as an implementation assistant under explicit engineering constraints.

### 4.1 Plan → inspect → implement → test → review

1. Inspect the existing repository, package scripts, source structure, tests, assessment instructions, and current Git state.
2. Understand the existing implementation before changing it.
3. Break work into small tasks with clear acceptance criteria.
4. Write or update tests for the expected behaviour.
5. Implement the smallest change that satisfies the tests.
6. Run the relevant tests immediately.
7. Run type checking, linting, formatting, and builds.
8. Review diffs for security, regression risk, and scope creep.
9. Update documentation based on verified implementation, not assumptions.
10. Keep a record of AI usage and preserve complete tool histories.

### 4.2 TDD workflow

For each business rule:

- **Red:** add a test that demonstrates the missing or incorrect behaviour.
- **Green:** implement the smallest correct solution.
- **Refactor:** improve structure without changing behaviour, then rerun tests.

The assessment specifically expects a visible Red-Green-Refactor trail in Git history. Do not manufacture historical commits or rewrite the repository history to make the trail appear stronger than it is. If the existing history does not demonstrate TDD adequately, be transparent and explain the actual workflow.

### 4.3 Concurrency-first mindset

The most important correctness property is that simultaneous booking requests cannot oversell inventory.

Core invariants to verify:

1. `0 <= seatsAvailable <= totalSeats`
2. `seatsAvailable = totalSeats - sum(tickets for confirmed bookings)`
3. A booking is cancelled at most once.
4. A booking's stored total equals `tickets × unitPriceAtBooking`.
5. Event codes remain unique.
6. No booking is confirmed for an event that has already started.

Test simultaneous requests and inspect persisted database state, not just HTTP response codes.

### 4.4 Human review and responsibility

- AI-generated code must be reviewed.
- Never accept a suggested implementation only because a model produced it.
- Verify security boundaries, validation, error handling, database semantics, and race conditions.
- Run tests after changes.
- Keep secrets out of prompts, commits, screenshots, logs, and documentation.
- Be able to explain the implementation and trade-offs independently during the interview.

---

## 5. Reconstructed prompt index — AI-assisted development sessions

The following sections capture the major instructions and task themes used to guide the coding agent. They are reconstructed summaries of the work instructions, not verbatim exports of every historical conversation. Where an original prompt is available in the actual ChatGPT or agent history, export that original conversation separately.

### Prompt 1 — Understand the assessment before coding

```text
Read the Incubyte Event Ticket Booking System assessment carefully before making changes.

Extract every functional requirement, API endpoint, business rule, frontend requirement,
TDD expectation, Git rule, AI usage requirement, documentation requirement, and submission
deliverable.

Create a requirement-to-implementation checklist. Do not silently skip requirements.
Distinguish mandatory requirements from optional bonus work.

Do not begin feature development until the existing repository and assessment scope
are understood. Keep the implementation focused on the assessment.
```

### Prompt 2 — Architecture and project setup

```text
Inspect the repository and propose a maintainable full-stack architecture for the
Event Ticket Booking System.

Use a TypeScript monorepo with React/Vite on the frontend and Node/Express on the
backend, connected to a persistent MongoDB database.

Keep routes, controllers, services, validation, models, middleware, and configuration
separated. Use environment-based configuration and safe defaults.

Do not introduce unnecessary infrastructure or unrelated features. Explain the
responsibility of each major layer before changing files.
```

### Prompt 3 — Authentication and authorization

```text
Implement and test registration and login with secure password hashing and JWT
authentication.

New registrations must receive the normal user role. A public registration request
must never be able to assign itself the admin role.

Protect authenticated routes and enforce admin-only event-management operations
on the backend, not merely by hiding frontend controls.

Validate input, return consistent errors, avoid leaking password hashes or secrets,
and add meaningful unit/integration tests.
```

### Prompt 4 — Event management

```text
Implement the event domain and required event APIs.

Support event creation, listing of upcoming events, search/filtering, updating,
deletion according to the chosen business rule, and admin-only add-seats.

Enforce unique event codes and validate event name, venue, category, date/time,
price, and inventory. Prevent invalid capacity changes from corrupting inventory.

Add tests for duplicate event codes, invalid input, past events, search filters,
capacity changes, and authorization failures.
```

### Prompt 5 — Atomic booking and inventory protection

```text
Implement ticket booking with concurrency safety.

Do not use a read-then-write inventory check. Use a conditional atomic database
update that decrements inventory only when sufficient seats remain and the event
has not started.

Keep the inventory update and booking creation consistent using a MongoDB
transaction or another explicitly justified safe approach.

Store ticket quantity, user, event, booking timestamp, status, unit price snapshot,
and total price snapshot. Use integer paise for money.

Reject invalid quantities, overselling, bookings for started events, and unauthorized
requests without changing inventory.
```

### Prompt 6 — Cancellation correctness

```text
Implement booking cancellation so only the booking owner can cancel and only before
the event starts.

Cancellation must update the booking state and restore inventory exactly once.
Protect against duplicate and simultaneous cancellation requests.

Use atomic conditional updates and a transaction where required. Add tests for
wrong owner, already-cancelled booking, event already started, and two concurrent
cancellation requests. Verify persisted inventory and booking state.
```

### Prompt 7 — Concurrency and idempotency tests

```text
Review the booking and cancellation tests for genuine concurrency coverage.

Test multiple independent users attempting to buy the remaining tickets at the
same time. Include a last-two-tickets scenario where two users each request two
tickets while only two are available.

Assert the exact number of successful and failed requests, persisted booking
records, and final inventory. Check the invariant that available seats equal
capacity minus confirmed bookings.

Test repeated requests with the same idempotency key, including the same key
with a different request body. Do not use sleeps as a substitute for deterministic
concurrency coordination.
```

### Prompt 8 — Frontend implementation

```text
Build the React single-page experience around the actual backend API.

Include registration, login, event discovery, search/filtering, ticket quantity
selection, booking confirmation, My Bookings, cancellation, and admin event
management.

Show clear loading, empty, success, and error states. Disable booking for sold-out
or already-started events. Keep the design responsive and accessible.

Do not invent payment functionality. Do not add a payment gateway. Keep UI state
and API responses consistent with the backend.
```

### Prompt 9 — UI quality and product polish

```text
Review the existing UI as a product experience, not as a generic component demo.

Improve hierarchy, typography, spacing, responsive layouts, event discovery cards,
forms, feedback states, and admin usability where needed.

Preserve working functionality and existing design decisions where they are sound.
Avoid unnecessary animation, decorative clutter, and broad rewrites. Check mobile
and desktop layouts and keyboard/accessibility basics.
```

### Prompt 10 — Email/OTP and environment handling

```text
Inspect the existing email verification and notification implementation.

Verify OTP lifecycle, expiry, resend limits, attempt limits, safe storage, and
failure handling. Never expose an OTP in a production API response or logs.

Use environment variables for SMTP/email credentials. Keep secrets out of source
control and provide accurate .env.example files with placeholder values only.

Do not claim production email delivery is verified merely because local email
testing works. Document any hosting limitations and the exact configuration needed.
```

### Prompt 11 — Test and quality verification

```text
Inspect package.json scripts first. Run the actual available test, typecheck, lint,
format-check, and build commands.

Do not invent scripts or report a command as passed unless it completed successfully.

Run all backend and frontend tests. Report exact test-file and test counts, failures,
and relevant concurrency coverage. Fix regressions before proceeding.

After formatting or code changes, rerun the relevant verification commands.
```

### Prompt 12 — Git and repository integrity

```text
Inspect the current Git branch, remotes, commit history, working tree, tracked files,
and ignored files before making Git changes.

Preserve the existing commit history and branch. Do not reset, rebase, force-push,
or rewrite old commits.

Check that secrets and populated .env files are not tracked. Do not commit or push
until the complete diff has been reviewed and the intended author identity is confirmed.

For AI-assisted commits, follow the assessment's co-author trailer requirement
truthfully. Never invent an AI tool identity or add a trailer to a commit where it
was not used.
```

### Prompt 13 — Documentation and assessment compliance

```text
Audit README.md against the assessment PDF and the actual code.

The README must explain the project, architecture, features, backend and frontend
local setup, environment variables, screenshots, actual test results, and a detailed
"My AI Usage" section describing tools, use cases, and reflection.

Add accurate API and deployment instructions. Document limitations honestly.
Do not claim features, coverage percentages, deployment, or test results that have
not been verified.

Keep the complete raw AI conversation exports in the root prompts/ directory.
A reconstructed prompt summary is not a substitute for the assessment's raw-history
requirement.
```

### Prompt 14 — Docker and deployment readiness

```text
Inspect the existing Dockerfiles, docker-compose.yml, .dockerignore, Render
Blueprint, health endpoint, CORS configuration, and frontend API base URL.

Validate configuration and fix only genuine issues. Ensure production configuration
does not contain secrets or hardcoded localhost URLs.

Ensure the frontend supports SPA route fallback. Ensure the backend listens on
the platform-provided PORT and exposes the configured health check.

Do not claim Docker image builds or live Render deployment have passed unless
they have actually been executed and verified.
```

### Prompt 15 — Final release audit and ZIP packaging

```text
Perform a final submission audit without adding features or refactoring working code.

Verify the submission archive exists, opens, extracts into a clean directory,
and contains all required source, tests, docs, screenshots, prompts, configuration,
and .env.example files.

Exclude .git, node_modules, dist, populated .env files, caches, logs, and unrelated
internal tooling. Scan tracked files for secrets.

Check README claims against the implementation and actual test output. Verify
screenshots are genuine application screenshots. Identify missing raw AI histories
as NOT VERIFIED rather than fabricating them.

Report each requirement as PASS, FAIL, or NOT VERIFIED with evidence and an exact
next action. Do not commit or push. Do not add a payment gateway.
```

### Prompt 16 — Final no-feature-change submission gate

```text
The engineering verification is complete. Do not add features, refactor working
code, or change business logic.

Review the current ZIP, assessment checklist, README, screenshots, prompts folder,
security hygiene, Git state, and outstanding deployment/Docker status.

Give a final evidence-based submission matrix. Separate verified results from
assumptions. Do not claim Docker or Render was tested if it was not.

Do not commit, push, set Git author identity, delete files, or rewrite history.
Finish with READY FOR SUBMISSION or NOT READY FOR SUBMISSION and explain why.
```

---

## 6. Current reported verification results

These results are copied from the Antigravity release report and should be retained only if the local command output confirms them.

| Check | Reported result |
|---|---|
| Backend tests | 101/101 passed across 12 test files |
| Frontend tests | 13/13 passed across 2 test files |
| Total tests | 114 passed |
| Typecheck | Passed |
| Lint | Passed |
| Prettier format check | Passed |
| Frontend and backend build | Passed |
| Booking concurrency | Last-two-tickets test passed: one booking succeeds, one fails, inventory reaches zero |
| Cancellation concurrency | Concurrent cancellation test passed |
| Docker build/runtime | Not verified; Docker CLI unavailable on the machine |
| Render deployment | Not verified; Blueprint configuration prepared, manual deployment remains |
| Submission ZIP | Reported readable, fresh extraction successful, 106 files |
| Git commit/push | Not done; working tree contains uncommitted changes |
| Git author identity | `user.name` and `user.email` unset |
| Raw AI chat exports | Not present in full; reconstructed summary only |

Do not turn a reported result into a stronger claim than the available evidence supports.

---

## 7. Final repository checklist

### A. Application and functional requirements

- [ ] Registration works.
- [ ] Login works.
- [ ] JWT-protected routes reject unauthenticated users.
- [ ] Public registration cannot create an admin.
- [ ] Admin can create events.
- [ ] Admin can update events.
- [ ] Admin can delete events according to the implemented policy.
- [ ] Admin can add seats.
- [ ] Upcoming event listing works.
- [ ] Search and filters work.
- [ ] Booking quantity validation works.
- [ ] Sold-out and started events cannot be booked.
- [ ] Booking persists correct user, event, quantity, price snapshot, total, timestamp, and status.
- [ ] Inventory cannot be oversold under concurrent requests.
- [ ] User can see their own bookings.
- [ ] Only booking owner can cancel.
- [ ] Cancellation after event start is rejected.
- [ ] Duplicate/concurrent cancellation restores seats only once.
- [ ] No payment gateway or unrelated payment feature has been introduced.

### B. Tests and engineering quality

- [ ] Full backend test suite passes.
- [ ] Full frontend test suite passes.
- [ ] Concurrency tests assert database state, not only response status.
- [ ] Typecheck passes.
- [ ] Lint passes.
- [ ] Format check passes.
- [ ] Production build passes.
- [ ] No unverified coverage percentage is claimed.
- [ ] Error handling and validation are consistent.
- [ ] Admin authorization is enforced server-side.

### C. README and documentation

- [ ] Project overview and problem statement.
- [ ] Feature list.
- [ ] Technology stack.
- [ ] Architecture and data flow.
- [ ] Folder structure.
- [ ] Prerequisites.
- [ ] Root install instructions.
- [ ] MongoDB setup and replica-set/transaction requirements.
- [ ] Backend environment setup and run instructions.
- [ ] Frontend environment setup and run instructions.
- [ ] API endpoint documentation.
- [ ] Authentication and role behaviour.
- [ ] Booking and cancellation business rules.
- [ ] Atomic inventory/concurrency explanation.
- [ ] Test commands and actual test report.
- [ ] Screenshots of the real application.
- [ ] Docker instructions with verification status stated accurately.
- [ ] Render deployment instructions with verification status stated accurately.
- [ ] Known limitations and future work.
- [ ] Mandatory `My AI Usage` section: tools, how used, reflection.

### D. AI usage records — critical

- [ ] Export the complete ChatGPT conversations used for this assessment.
- [ ] Export the complete Antigravity conversations/sessions used for this assessment.
- [ ] Export any GitHub Copilot, Gemini, or other AI sessions used.
- [ ] If a tool cannot export, copy the complete conversation into a file and identify the tool.
- [ ] Preserve original content and order.
- [ ] Redact only credentials, personal information, and local paths as permitted.
- [ ] Do not submit only this reconstructed prompt index as the raw history.
- [ ] Store the exports in root `prompts/`.
- [ ] Confirm every assessment-related AI session is represented.

### E. Screenshots

- [ ] Event discovery desktop screenshot.
- [ ] Event discovery mobile screenshot.
- [ ] Registration screenshot.
- [ ] Login screenshot.
- [ ] Booking confirmation / My Bookings screenshot if possible.
- [ ] Admin dashboard screenshot if possible.
- [ ] Screenshots show the actual running application and contain no secrets or personal data.

### F. Security and cleanup

- [ ] No populated `.env` files tracked by Git.
- [ ] `.env.example` files contain placeholders only.
- [ ] No API keys, passwords, JWT secrets, SMTP credentials, or database credentials in source/docs/screenshots.
- [ ] Rotate credentials that were included in the shared ZIP.
- [ ] `.gitignore` covers environment files, dependencies, builds, caches, and logs.
- [ ] Remove generated `dist/`, `node_modules/`, caches, and logs from the submission archive.
- [ ] Keep required source files, tests, lockfile, Docker/Render config, docs, screenshots, and prompts.

### G. Git and final submission

- [ ] Review `git status`.
- [ ] Review all modified files (`M`).
- [ ] Review all untracked files (`??` / `U` in VS Code).
- [ ] Decide which untracked files are required; do not blindly add every file.
- [ ] Keep local `.env` files untracked and ignored.
- [ ] Inspect `git diff` and `git diff --stat`.
- [ ] Confirm correct personal Git author identity.
- [ ] Check commit history and whether Red-Green-Refactor is genuinely visible.
- [ ] Ensure each AI-assisted commit has a truthful AI co-author trailer.
- [ ] Commit all intended final work.
- [ ] Push to the correct GitHub repository and branch.
- [ ] Verify GitHub shows the final commit and required files.
- [ ] If submitting a bundle instead, create it after committing and run `git bundle verify`.
- [ ] Submit the repository/bundle link using the assessment's submission form.

---

## 8. Understanding the VS Code Git indicators in the screenshot

The Explorer decorations indicate file status:

- `U` means **Untracked**: Git is not tracking the file yet. It will not be included in a commit unless intentionally added.
- `M` means **Modified**: Git already tracks the file, and the working copy has changes not yet committed.
- A file with no Git decoration may be unchanged or ignored; check with Git commands.

The screenshot shows a root `.env` file. Keep it local and do not add it to Git or the submission ZIP. Confirm it is ignored and not tracked:

```bash
git check-ignore -v .env
git ls-files --error-unmatch .env
```

The second command should fail if `.env` is not tracked. Also inspect all environment files:

```bash
git status --short
git ls-files | findstr /i ".env"
```

Expected tracked environment templates include `.env.example` files. Populated `.env` files must remain untracked and excluded.

Do not blindly stage everything with `git add .`. Review the list first.

---

## 9. Suggested final Git review commands

Run from the repository root:

```bash
git status --short
git branch --show-current
git remote -v
git log --oneline --decorate -20
git diff --stat
git diff
git ls-files
```

After confirming the intended author identity and reviewing all changes:

```bash
git config user.name
git config user.email
```

Only set these to the candidate's own correct identity. Do not use the laptop owner's identity by default.

Stage only intended files, then review the staged diff:

```bash
git add <specific-files>
git diff --cached --stat
git diff --cached
```

Commit with a descriptive message and accurate AI co-author trailer when applicable. Push only after final review and explicit approval.

---

## 10. Outstanding risks and actions

1. **Raw AI history is the largest assessment-compliance gap.** The assessment explicitly warns against summarized or edited histories. Export the real sessions.
2. **The Git working tree is not yet submitted.** Untracked and modified files need deliberate review and commit.
3. **The local `.env` shown in the VS Code screenshot must stay out of Git and the ZIP.**
4. **Credentials from the previously shared populated environment files should be rotated.**
5. **Docker remains unverified** until image build and runtime are tested on a machine with Docker.
6. **Render remains undeployed** until the Blueprint is connected, production variables are set, and live workflows are tested.
7. **The existing repository history must be inspected against the fresh-repository and TDD expectations.** Do not rewrite history to conceal a mismatch. If the current repo's first commit or history does not meet the assessment rule, disclose and resolve that honestly before submission.

---

## 11. Interview preparation — concepts to explain

Be ready to explain, in your own words:

- Why a conditional atomic inventory update is safer than reading seats and then updating them.
- How MongoDB transactions keep the inventory decrement and booking insertion consistent.
- How the application prevents two users from booking the same remaining tickets.
- Why cancellation must use a conditional state transition.
- Why booking price is snapshotted rather than recalculated from the event's current price.
- Why money is stored as integer paise rather than floating-point rupees.
- How JWT authentication and role-based authorization work.
- Why admin role assignment is not accepted from public registration.
- How idempotency prevents duplicate bookings from retried requests.
- How OTP/email verification is implemented and how email delivery failures are handled.
- What the tests prove and what they do not prove.
- Which parts were AI-assisted, how outputs were reviewed, and what you personally changed or decided.

---

## 12. Final submission decision

Do not mark the project fully submission-ready until all mandatory assessment items are checked, especially:

- Genuine complete AI histories are present in `prompts/`.
- Required code and documentation are committed.
- The public repository or verified Git bundle is accessible.
- The final README and test report match the actual code.
- No secrets are exposed.

Deployment is optional bonus work according to the assessment PDF; it is not a substitute for the mandatory repository, documentation, test report, and raw AI histories.

**Final status should be evidence-based:** mark each item PASS, FAIL, or NOT VERIFIED. Never turn a planned action into a completed claim.
