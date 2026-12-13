# CrowdCue API Documentation

- `GET /health` — Service health check (`{"status":"ok"}`).
- `POST /api/auth/register` — Register customer or resume verification for pending account.
- `POST /api/auth/verify-email` — Verify 6-digit OTP.
- `POST /api/auth/resend-verification` — Resend OTP (enforces cooldown).
- `POST /api/auth/login` — Authenticate verified user (returns JWT access token; redirects pending users).
- `GET /api/auth/me` — Current authenticated user profile.
- `GET /api/events` — Public published upcoming events with search, category, city, and pagination.
- `GET /api/events/:id` — Public event details.
- `GET /api/events/admin` — Admin-only full event listing.
- `POST /api/events`, `PATCH /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/seats` — Admin-only event & inventory management.
- `POST /api/bookings` — Atomic booking with `Idempotency-Key` header (UUID).
- `GET /api/bookings/me` — Authenticated customer booking history.
- `POST /api/bookings/:id/cancel` — Atomic cancellation and one-time inventory restoration.
