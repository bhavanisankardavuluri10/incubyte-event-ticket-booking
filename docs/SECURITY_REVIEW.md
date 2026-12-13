# CrowdCue Security Review

- **Authentication**: Passwords hashed with `bcrypt`; OTPs generated with `crypto.randomInt` and stored hashed.
- **Authorization**: JWT bearer tokens verified by `authenticate`; admin routes protected by `authorize("admin")`. No public admin registration exists.
- **Concurrency & Idempotency**: MongoDB `snapshot` / `majority` transactions prevent overselling and double-restoration; unique `(userId, idempotencyKey)` index + SHA-256 request fingerprint prevent duplicate bookings.
- **Rate Limiting & Headers**: `helmet()`, `cors()` restricted to `FRONTEND_ORIGIN`, and `express-rate-limit` on `/api/auth` and `/api`.
- **Secrets**: `.env` files are gitignored; no credentials are exposed to Vite or logs.
