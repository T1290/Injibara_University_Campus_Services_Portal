# Phase 3 Implementation — Authentication, RBAC, Password Reset, Audit

## Scope completed
- JWT authentication with bcrypt password hashing.
- Login, logout, current-user profile endpoint, and self-service password change.
- Backend role-based access control (RBAC) using roles loaded from the database on every request.
- Admin-assisted password reset:
  - single-use numeric code
  - bcrypt-hashed at rest
  - 15-minute expiry
  - invalidated after use or on superseding issue
  - issuing admin receives the code once to convey to the verified user
  - development console print (non-production only)
- Audit logging for authentication, password, and reset events.
- Prisma transactions for sensitive operations.

**Not implemented in this phase:** service-request APIs, uploads, notifications, reporting, and frontend integration.

## Roles covered
The brief names seven roles. The approved SRS additionally defines **University Management**, which is seeded and supported by RBAC:

1. Student
2. Instructor / Academic Staff
3. Administrative Staff
4. Service Desk Coordinator
5. Service Technician
6. Service Supervisor
7. System Administrator
8. University Management (SRS)

Portal selection cannot grant permissions: access is derived only from `UserRole` records of the authenticated account.

## API endpoints

### Public
| Method | Path | Purpose | Protection |
|---|---|---|---|
| POST | `/api/v1/auth/login` | Authenticate and issue JWT | Rate limited |
| POST | `/api/v1/auth/password-reset/complete` | Complete reset with email + code + new password | Rate limited |

### Authenticated
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/auth/me` | Safe current-user profile (no password hash) |
| POST | `/api/v1/auth/logout` | Revoke all current tokens via `tokenVersion` |
| POST | `/api/v1/auth/change-password` | Change own password; returns a fresh token |

### Administrator only (`SYSTEM_ADMIN`)
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/admin/users/:userId/password-reset` | Issue a single-use reset code |
| POST | `/api/v1/admin/password-resets/:resetCodeId/invalidate` | Invalidate an unused code with optional reason |

## Security decisions
- Passwords: bcrypt (configurable cost, default 12). No plaintext passwords stored or returned.
- Reset codes: generated with `crypto.randomInt`, bcrypt-hashed before storage. Plain code is never stored in the database or audit log.
- JWT: signed with `JWT_ACCESS_SECRET`; payload contains `sub` and `ver` only. Roles are fetched from the database on each request, so role removal/deactivation takes effect immediately.
- Logout/token revocation: `User.tokenVersion` increments on logout, password change, and password reset; old tokens fail with `TOKEN_REVOKED`.
- Account state: only `ACTIVE` accounts can authenticate or use protected routes.
- Rate limiting: in-memory fixed-window limiter for public auth endpoints.
- Validation: Zod schemas for auth inputs; UUID params validated.
- Errors: consistent `{ success:false, error:{ code, message, details? } }`; production hides internal error messages.
- Transactions:
  - login success update + audit
  - logout token-version bump + audit
  - password change + audit
  - reset issuance (invalidate prior + create code + two audit rows)
  - reset completion (consume code + password update + invalidate others + audit)
  - reset invalidation + audit
- Audit records contain actor, target, action, entity, timestamp, IP, and user agent. No secrets are recorded.

## Schema changes applied
- `User.tokenVersion` added for server-side token revocation.
- `Feedback` unique constraint changed to `@@unique([requestId])` per approval.
- `AuditAction.PASSWORD_RESET_FAILED` added.
- Initial migration SQL generated at:
  - `prisma/migrations/20261213000000_init_campserve_schema/migration.sql`

## Files added/changed
- `src/constants/roles.ts`, `src/constants/permissions.ts`
- `src/types/express.d.ts`
- `src/utils/apiError.ts`, `asyncHandler.ts`, `jwt.ts`, `password.ts`, `resetCode.ts`, `requestMeta.ts`
- `src/middleware/authenticate.ts`, `authorize.ts`, `validate.ts`, `validateUuidParam.ts`, `rateLimit.ts`, `notFound.ts`, `errorHandler.ts`
- `src/repositories/user.repository.ts`, `passwordReset.repository.ts`
- `src/services/audit.service.ts`, `auth.service.ts`, `passwordReset.service.ts`
- `src/controllers/auth.controller.ts`, `passwordReset.controller.ts`, `adminPasswordReset.controller.ts`
- `src/validators/auth.validator.ts`
- `src/routes/auth.routes.ts`, `admin.routes.ts`, `index.ts`
- `src/app.ts`, `src/server.ts` updated
- `prisma/schema.prisma`, `prisma/seed.ts`, `.env.example`
- `vitest.config.ts`, `tests/setup.ts`, `tests/unit.test.ts`, `tests/integration/auth.test.ts`

## Test status (actual)
Executed:
```text
npm run typecheck  -> passed
npm run build      -> passed
npm test           -> 9 unit tests passed; 30 integration tests skipped
```

Integration tests were **not executed** because the local PostgreSQL password is unavailable. They are written and will run against a dedicated test database when `TEST_DATABASE_URL` is provided. The integration suite covers:
- login success for every role
- wrong password / unknown email
- inactive and suspended accounts
- token required / malformed token
- `/auth/me` safe response
- admin-only reset issuance for every role (403 for non-admin)
- logout token revocation
- change password and old-token revocation
- reset issuance: hashed code, 15-minute expiry, single use
- expired code rejection
- admin invalidation
- code bound to the target user
- audit actions for login, logout, password change, and reset events

## Required next action
Create `backend/.env` from `.env.example` with the local `DATABASE_URL`, and create a dedicated test database plus `backend/.env.test` containing `TEST_DATABASE_URL`. Both files are gitignored. Then the migration can be applied and the 30 integration tests executed.

No temporary PostgreSQL cluster was created, and the existing PostgreSQL authentication configuration was not modified.
