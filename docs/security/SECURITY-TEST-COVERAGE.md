# Security Test Coverage

| Area | Coverage | Result |
|---|---|---|
| HTTP headers / Helmet | CSP, frame options, referrer policy, nosniff, no X-Powered-By | PASS |
| CORS | Allowed origin echoed; foreign origin never allowed | PASS |
| Authentication | Missing, invalid, malformed tokens; logout revocation | PASS |
| JWT / session | Token version revocation verified | PASS |
| Password storage | bcrypt hashes only; no plaintext in responses | PASS |
| RBAC - SYSTEM_ADMIN | Admin users endpoint 200; own profile 200 | PASS |
| RBAC - STUDENT | Admin 403; own profile 200 | PASS |
| RBAC - INSTRUCTOR | Admin 403; own profile 200 | PASS |
| RBAC - ADMIN_STAFF | Admin 403; own profile 200 | PASS |
| RBAC - COORDINATOR | Admin 403; own profile 200 | PASS |
| RBAC - TECHNICIAN | Admin 403; own profile 200 | PASS |
| RBAC - SUPERVISOR | Admin 403; own profile 200 | PASS |
| RBAC - MANAGEMENT | Admin 403; own profile 200 | PASS |
| Object-level authorization (IDOR) | `/users/me/profile` returns only the caller; cross-user fetch and role change rejected | PASS |
| Input validation | Malformed JSON, invalid UUID, wrong types, oversized body | PASS (after fix) |
| Injection | SQL and XSS payloads in login and search | PASS |
| File uploads | Auth required; non-image avatar rejected | PASS |
| Error handling | JSON 404 without stack traces | PASS |
| Rate limiting | Repeated failed logins -> 429 | PASS |
| Password recovery | Hash-only tokens, single use, sessions revoked, generic responses (integration suite) | PASS |
| Secrets in source control | No tracked env/secret files; no hardcoded secrets in `src` | PASS |
| Dependencies | Frontend 0 vulnerabilities; backend Prisma/Vitest advisories | OPEN (SEC-05/06) |
| Database | Referential integrity, unique constraints, archived accounts blocked by status | PASS |

Eight roles assessed: 8/8. Live probes: 41 (38 passed initially; 2 fixed and retested; 1 false positive reclassified).
