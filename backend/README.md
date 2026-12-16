# INU CampServe Backend (Phase 3)

Backend foundation for **INU CampServe** (Injibara University Campus Services Request Management System).

This folder contains backend initialization, the Prisma/PostgreSQL data model, and Phase 3 authentication/RBAC/password-reset/audit APIs.
Service-request APIs and frontend integration are not implemented yet.

## Stack (approved)

- Node.js + Express.js
- TypeScript
- PostgreSQL
- Prisma ORM
- JWT (planned)
- bcrypt (password hashing)
- Zod (validation, planned)
- Multer (controlled uploads, planned)
- Swagger/OpenAPI (planned)

## What exists in Phase 3

- Backend project scaffold (`package.json`, `tsconfig.json`, `.env.example`, `.gitignore`)
- Express bootstrap (`src/app.ts`, `src/server.ts`) with `/health` endpoint
- Prisma schema (`prisma/schema.prisma`) + initial migration SQL
- Seed script (`prisma/seed.ts`) for roles, 5 service categories, service teams, and dev admin
- Authentication APIs: login, logout, `/auth/me`, change password
- Admin-assisted password-reset APIs with single-use hashed codes (15-minute expiry)
- Backend RBAC middleware and audit logging
- Unit tests + database integration test suite
- Documentation: `docs/phase-2-migration-plan.md`, `docs/phase-3-implementation.md`

## Phase 3 API summary

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/change-password`
- `POST /api/v1/auth/password-reset/complete`
- `POST /api/v1/admin/users/:userId/password-reset` (`SYSTEM_ADMIN`)
- `POST /api/v1/admin/password-resets/:resetCodeId/invalidate` (`SYSTEM_ADMIN`)

See `docs/phase-3-implementation.md` for security decisions and test status.

## Prerequisites

- Node.js 20+
- npm
- PostgreSQL 14+ (local or remote)

## Setup (local)

```powershell
cd "C:\Users\tutma\Desktop\INU CampServe\Injibara_University_Campus_Services_Portal\backend"
npm install
Copy-Item .env.example .env
```

Edit `.env` and set a real `DATABASE_URL` and strong `JWT_ACCESS_SECRET`.

Example:

```env
DATABASE_URL="postgresql://postgres:<password>@localhost:5432/inu_campserve?schema=public"
```

Create the database once (psql/pgAdmin):

```sql
CREATE DATABASE inu_campserve;
```

## Prisma commands

```powershell
npm run prisma:generate
npm run prisma:migrate:dev -- --name init
npm run prisma:seed
```

For production-style migration apply (no dev prompt):

```powershell
npm run prisma:migrate:deploy
```

## Tests

```powershell
npm test
```

Integration tests require `TEST_DATABASE_URL` pointing to a dedicated test database whose name contains `test`, e.g. `postgresql://postgres:<password>@localhost:5432/inu_campserve_test?schema=public`. Set it in the shell (not committed) before running tests:

```powershell
$env:TEST_DATABASE_URL="postgresql://postgres:<password>@localhost:5432/inu_campserve_test?schema=public"
npm test
```

## Run (Phase 2 bootstrap only)

```powershell
npm run dev
```

Health check:

- `GET http://localhost:4000/health`

## Password reset decision (Phase 2 baseline)

No email/SMS integration. Admin-assisted secure reset flow (to be implemented in API phase):

- Authorized admin verifies user identity.
- Admin issues a single-use temporary reset code.
- Only a **hashed** code is stored (`PasswordResetCode` table).
- Code expires after 15 minutes and is invalidated after use.
- Reset actions are recorded in `AuditLog`.
- Admins never see user passwords.
- In development, reset code may be printed to server console only.

## Security notes

- No secrets in source control (`.env` is ignored).
- No plain-text passwords.
- No password hashes exposed in API responses (API phase rule).
- Request/status/assignment/audit history is append-oriented in the data model.
- `referenceNumber` is unique and must never be reused.

## Next phase (after approval)

Phase 3+ (not started): migrations execution in target DB, auth/RBAC, request workflow APIs, uploads, notifications, reports, tests, Swagger, frontend integration.
