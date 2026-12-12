# SideStage Authentication Lifecycle Acceptance Report

## 1. Root Cause

- Previously, `AuthService.register` threw `409 EMAIL_ALREADY_EXISTS` for _all_ existing users—including unverified `PENDING_VERIFICATION` accounts—and `AuthService.login` threw `403 EMAIL_NOT_VERIFIED` without triggering OTP recovery or redirecting the user to `/verify-email`.

## 2. Lifecycle Changes Implemented

- **Pending Account Recovery on Registration (`backend/src/modules/auth/auth.service.ts`)**:
  - Verified accounts (`emailVerifiedAt !== null`) return `409 EMAIL_ALREADY_EXISTS` with `"An account with this email already exists. Please sign in."`.
  - Unverified accounts (`emailVerifiedAt === null`) preserve the existing account (never overwriting name or password), issue a fresh OTP if cooldown permits, and return `verificationResumed: true` so the user is routed to `/verify-email`.
- **Pending Account Recovery on Login (`backend/src/modules/auth/auth.service.ts` & `frontend/src/features/auth/AuthPages.tsx`)**:
  - Unverified accounts with a matching password trigger `issueVerificationOtpIfAllowed` (respecting cooldown, never failing on transient email errors) and return `403 EMAIL_NOT_VERIFIED`.
  - `LoginPage` automatically redirects `EMAIL_NOT_VERIFIED` to `/verify-email?email=...&resumed=1`.

## 3. Status Summary

| Scenario                                             | Status                                                                                                         |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Pending-account recovery on re-registration & login  | IMPLEMENTED & AUTOMATED TEST PASS                                                                              |
| OTP hashing, expiry, attempt limits, resend cooldown | IMPLEMENTED & AUTOMATED TEST PASS                                                                              |
| Real Resend delivery                                 | BLOCKED BY EXTERNAL CONFIGURATION (requires `EMAIL_PROVIDER=resend` + verified `EMAIL_FROM` in `backend/.env`) |
