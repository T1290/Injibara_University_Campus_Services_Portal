# INU CampServe Backend

Express + TypeScript + Prisma + PostgreSQL REST API for **INU CampServe**, the
Injibara University Campus Services Request Management System (Project 8).

## Modules

- **Auth & RBAC** - login/logout with JWT bearer tokens, token revocation, role
  and permission enforcement, admin-assisted password reset, audit logging.
- **Catalog** - service categories, services, service teams, team technicians,
  campus locations.
- **Requests** - submission with unique reference numbers, descriptions,
  priorities, optional attachments, search and filtering (category, status,
  priority, location, team, date range, text, sort).
- **Assignments** - assign, reassign, accept, decline; assignment history.
- **Work & resolution** - work updates, clarifications, resolutions, approval,
  closure and reopening with an enforced status machine.
- **Notifications & notices** - per-user notifications for request events and
  published service notices.
- **Administration** - users and roles, categories, services, teams,
  locations, notices, audit logs, reports and CSV export.

## Stack

- Node.js + Express.js + TypeScript
- PostgreSQL + Prisma ORM
- JWT (bearer) authentication, bcrypt password hashing
- Zod validation
- Multer for controlled request attachments (size and MIME limited)
- Vitest + Supertest for unit, route and database integration tests

## Setup (local)

```powershell
cd backend
npm install
Copy-Item .env.example .env    # set DATABASE_URL and JWT_ACCESS_SECRET
npm run prisma:generate
npm run prisma:migrate:dev
npm run prisma:seed
npm run dev                   # http://localhost:4000
```

Health check: `GET http://localhost:4000/health`.

## Initial account manifest

`npm run prisma:seed` synchronizes the approved 32-account manifest
(`backend/src/constants/accountManifest.ts`): 1 SYSTEM_ADMIN (TUT MACHAR), 10
students, 5 administrative staff, 5 technicians, 3 coordinators, 3 supervisors,
3 instructors and 2 management users.

- The seed never creates accounts and never assigns or changes email addresses.
  Emails are explicit administrator-supplied fields managed in User Management
  (`@inu.edu.et` required for new accounts). TUT MACHAR keeps `example@inu.edu.et`.
- Accounts are matched by full name; roles and role-specific profiles are kept in
  sync. Missing accounts are reported, not invented.
- The manifest is validated before any database write and re-running the seed is
  idempotent.
- Accounts outside the manifest are archived by deactivation (never deleted), so
  historical records remain intact, and are excluded from User Management.
- Manifest synchronization is skipped when `NODE_ENV=production` unless
  `SEED_MANIFEST_ACCOUNTS=true`.

## Password recovery

Two paths share one `password_reset_tokens` table, token generator, 20-minute
expiry, password policy, session revocation and audit trail:

1. **Self-service.** `POST /auth/forgot-password` accepts `{ email }` or
   `{ universityId }` and always returns
   `"If an active account matches, a reset link has been sent."` For active
   accounts it stores only the SHA-256 hash of a 256-bit token and delivers
   `${FRONTEND_URL}/reset-password?token=...`.
   `GET /auth/reset-password/validate?token=...` checks the link and
   `POST /auth/reset-password` (`{ token, newPassword }`) redeems it, revoking
   all existing sessions.
2. **Administrator-assisted.** `POST /admin/users/:id/reset-link`
   (ADMIN_USERS permission) returns `{ resetUrl, expiresAt }` once for an active
   account. The administrator communicates the link securely to the verified
   owner. Reissuing invalidates earlier links.

Mail delivery is controlled by `MAIL_MODE`:
- `console` (default in development): the reset link is printed in the backend
  terminal; nothing is emailed. Never used in production.
- `smtp`: Nodemailer delivers via `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
  `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (compatible with Mailpit/MailHog).

## Tests

```powershell
npm test
```

Integration tests run only when `TEST_DATABASE_URL` points to a dedicated test
database whose name contains `test`, for example:

```powershell
$env:TEST_DATABASE_URL="postgresql://postgres:<password>@localhost:5432/inu_campserve_test?schema=public"
npm test
```

## Security notes

- No secrets in source control (`.env` is ignored).
- No plain-text passwords; bcrypt hashes only.
- Authorization is enforced on the server for every route.
- Uploads are restricted by MIME type and size; stored names are server-generated.
- Request/status/assignment/audit history is append-oriented.
- `referenceNumber` is unique and never reused.
