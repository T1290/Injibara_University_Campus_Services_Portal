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

## Development demo accounts

`npm run prisma:seed` provisions one development account per supported role.
They are created **only** when `NODE_ENV` is not `production` and
`SEED_DEMO_USERS` is not `false`; production accounts must be created through
the administrator user-provisioning API.

| Role | Email | Workspace |
|---|---|---|
| Student | `demo.student@inu.edu.et` | Requester |
| Instructor | `demo.instructor@inu.edu.et` | Requester |
| Administrative Staff | `demo.adminstaff@inu.edu.et` | Requester |
| Service Desk Coordinator | `demo.coordinator@inu.edu.et` | Coordinator |
| Service Technician | `demo.technician@inu.edu.et` | Technician (member of Electrical Services team) |
| Service Supervisor | `demo.supervisor@inu.edu.et` | Supervisor |
| University Management | `demo.management@inu.edu.et` | Management (read-only reports) |
| System Administrator | `demo.sysadmin@inu.edu.et` | Administration |

The demo password defaults to `CampServe123!` and can be overridden with
`SEED_DEMO_PASSWORD` before seeding. Re-running the seed is idempotent: existing
accounts, passwords and profile details are preserved and only missing roles or
accounts are added. These credentials are for local development and testing
only - never use them in a deployed environment.

## Password recovery

Two paths are supported:

1. **Email reset link (primary).** `POST /auth/password-reset/request` always
   returns the same generic message. For active accounts it creates a
   single-use token (only its SHA-256 hash is stored, valid for
   `PASSWORD_RESET_TOKEN_TTL_MINUTES`, default 30) and emails
   `${FRONTEND_URL}/reset-password?token=...`. The link is validated with
   `GET /auth/password-reset/validate?token=...` and redeemed with
   `POST /auth/password-reset/confirm` (`{ token, newPassword }`), which also
   revokes all existing sessions.
2. **Administrator-issued code (break-glass).** `POST /admin/users/:id/password-reset`
   issues a one-time code redeemed at `POST /auth/password-reset/complete`
   (`{ email, code, newPassword }`).

Email delivery needs `SMTP_HOST` (plus port, user, password and from address as
appropriate). Without SMTP the API still responds normally, but no email is
delivered: in development the reset link is printed to the server console, and
in production the failure is logged without the link.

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
