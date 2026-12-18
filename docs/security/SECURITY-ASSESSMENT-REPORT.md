# Security Assessment Report

## Overall posture
The application demonstrates a solid security baseline for an academic project: hashed passwords, JWT with server-side revocation, enforced RBAC, validated inputs, Helmet headers, rate limiting, audited sensitive operations and hash-only recovery tokens. Two low-severity API defects were found and fixed. Remaining risks are dependency- and configuration-related.

## Confirmed application findings
| ID | Finding | Severity | Status |
|---|---|---|---|
| SEC-03 | Malformed JSON returned HTTP 500 instead of 400 | Low | Fixed and retested (400 `INVALID_JSON`) |
| SEC-04 | Oversized request body returned HTTP 500 instead of 413 | Low | Fixed and retested (413 `PAYLOAD_TOO_LARGE`) |

No Critical, High or Medium application vulnerabilities were confirmed.

## Configuration and dependency findings
| ID | Finding | Severity | Status |
|---|---|---|---|
| SEC-01 | A local database password remains in Git history (`backend/backend.env`, later untracked) | High | Open - rotate the password; history cleanup recommended |
| SEC-02 | `backend/backend.env` tracked in Git | High | Fixed (untracked, gitignored, file kept locally) |
| SEC-05 | `npm audit`: Prisma CLI chain (`@prisma/config` -> `effect`, `deepmerge-ts`) | High per audit (dev tooling context) | Open - needs a compatible Prisma upgrade |
| SEC-06 | `npm audit`: Vitest/Vite dev dependencies | Moderate | Open - dev only |
| SEC-07 | Rate limiter is in-memory and per process | Low | Accepted for the current deployment |
| SEC-08 | CORS always returns the fixed allowed origin header | Informational | Accepted - browsers block foreign origins |

## Verified controls (evidence: 41 live probes)
Helmet headers (CSP, X-Frame-Options, Referrer-Policy, nosniff), no X-Powered-By; CORS allow-list; 401 for missing/invalid/revoked tokens; logout revocation (`TOKEN_REVOKED`); admin endpoints 403 for all seven non-admin roles while each can read its own profile; `/users/me/*` derives identity from the token (no IDOR); role changes by students rejected; invalid UUIDs and wrong types 400; SQL and XSS payloads rejected safely; upload auth and MIME validation; JSON 404 without stack traces; login rate limiting (429).

## Limitations
No dynamic DAST tool or penetration-testing framework was available; tests were targeted, non-destructive probes plus the automated suites. TLS, real SMTP and multi-instance rate limiting could not be assessed in this environment.
