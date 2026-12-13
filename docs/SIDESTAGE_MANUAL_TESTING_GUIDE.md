# SideStage Manual Testing Guide

## 1. Running Services

- **Frontend**: `http://localhost:5173`
- **Backend Health**: `http://localhost:4000/health` (returns `{"status":"ok"}`)
- **Frontend API Proxy**: `http://localhost:5173/api/*` -> `http://localhost:4000/api/*`

## 2. Customer URLs

- **Event Discovery**: `http://localhost:5173/`
- **Event Details**: `http://localhost:5173/events/<eventId>`
- **Customer Registration**: `http://localhost:5173/register`
- **OTP Verification**: `http://localhost:5173/verify-email`
- **Customer Login**: `http://localhost:5173/login`
- **Booking History & Cancellation**: `http://localhost:5173/bookings`

## 3. Admin URLs

- **Admin Login**: `http://localhost:5173/login` (sign in with an admin account)
- **Admin Dashboard (Create, Edit, Delete, Add Seats)**: `http://localhost:5173/admin`

## 4. Admin Account Provisioning

- Public admin registration is intentionally disabled.
- To provision an admin locally, create a user via `/register` + `/verify-email` (or directly in MongoDB) and update `role: "admin"` in the `users` collection in MongoDB Atlas.

## 5. Manual Booking & Cancellation Inventory Check

1. On an event with `N` available seats:
   - Book `2` tickets -> `N - 2` available.
   - Book `3` tickets -> `N - 5` available.
   - Cancel the first booking (`2` tickets) on `/bookings` -> `N - 3` available.
   - Refresh the event page -> confirms `N - 3` available seats persisted in MongoDB.

## 6. Known Limitations

- `EMAIL_PROVIDER=console` logs/stores OTPs in memory for local testing unless `EMAIL_PROVIDER=resend` is configured with a verified `EMAIL_FROM` domain.
- No payment gateway or refund processing is implemented (reservations only).
