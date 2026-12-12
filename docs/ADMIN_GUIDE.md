# CrowdCue Admin Guide

- **Provisioning**: Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env` and run `npx --workspace=@event-ticket/backend tsx src/scripts/seed.ts`.
- **Dashboard**: Sign in at `/login` with the admin account and navigate to `/admin`.
- **Capabilities**: Create events, edit event metadata, publish/unpublish/cancel events, delete events, and add seats safely.
