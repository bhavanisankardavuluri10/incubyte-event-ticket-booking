# CrowdCue Architecture

CrowdCue is a modular-monolith event discovery and ticket booking platform built with npm workspaces:

- **Frontend (`frontend/`)**: React 19 + Vite + TypeScript + Tailwind CSS + React Router.
- **Backend (`backend/`)**: Node.js + Express + TypeScript + Mongoose + Zod.
- **Database**: MongoDB Atlas (replica set required for multi-document ACID transactions).
- **Email**: Provider-independent `EmailService` with `GmailSmtpEmailAdapter` (Nodemailer) and `DevelopmentEmailAdapter` (local console).
- **Scope**: Demo reservation system only — no payment gateway, checkout, or monetary refund processing.
