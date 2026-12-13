# CrowdCue — AI Development Prompts (Reconstructed Summary)

> Note: These are reconstructed, summarized representative prompts from the development sessions. All credentials, tokens, and local paths have been omitted.

1. **Architecture & Project Planning**: Scaffoled the npm workspaces monorepo (`backend/` Express + TypeScript + Mongoose + Zod, `frontend/` React + Vite + TypeScript + Tailwind CSS).
2. **Authentication & OTP**: Implemented bcrypt password hashing, JWT access tokens, 6-digit hashed OTP verification with expiry and attempt limits, and pending-account recovery on re-registration and login.
3. **Event Management**: Implemented public event discovery/search/filtering and admin-only event CRUD + seat addition.
4. **Booking & Inventory Concurrency**: Implemented atomic seat reservation (`reserveSeats`), MongoDB multi-document transactions (`snapshot` read concern, `majority` write concern), and SHA-256 request-fingerprinted `Idempotency-Key` handling.
5. **Cancellation & Inventory Restoration**: Implemented ownership-checked cancellation before event start with atomic one-time seat restoration.
6. **Email Integration**: Implemented provider-independent `EmailService` with `GmailSmtpEmailAdapter` (Nodemailer) and `DevelopmentEmailAdapter` (local console).
7. **Frontend & Accessibility**: Built responsive CrowdCue UI, protected routes, booking/cancellation flows, admin dashboard, and keyboard skip-to-content navigation.
