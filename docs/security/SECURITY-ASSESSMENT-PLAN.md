# Security Assessment Plan

## Scope
INU CampServe: React frontend, Express/TypeScript API (`/api/v1`, 108 endpoints), Prisma 6, PostgreSQL, JWT + bcrypt authentication, RBAC (8 roles), uploads, password recovery, notifications, audit logging, configuration and dependencies.

## Standards
OWASP Top 10, OWASP API Security Top 10, OWASP ASVS (applied proportionally to an academic project).

## Environment
Local development instance only (Windows, Node 26, PostgreSQL on localhost, Vite on 5173, API on 4000), with designated test accounts. No production or third-party system was targeted.

## Methodology (stages)
- **A. Configuration audit:** env handling, CORS, headers, secrets, dependency audit (`npm audit`), tracked-file scan.
- **B. Authentication:** hashing, login negatives, JWT validation, revocation via `tokenVersion`.
- **C. Authorization:** all eight roles against admin and self-service endpoints, IDOR checks.
- **D. API security:** validation, malformed input, oversized payloads, injection payloads, error consistency.
- **E. Uploads:** authentication, MIME validation, safe names.
- **F. Password recovery:** generic responses, hash-only storage, single use, sessions revoked.
- **G. Frontend:** token storage, guarded routes, no unsafe HTML rendering.
- **H. Regression:** backend suite, Playwright E2E, frontend tests and build.

## Safe-testing rules
Non-destructive payloads only, no credential disclosure, no database reset, no legitimate record modified, no security control weakened to make a test pass.
