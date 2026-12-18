# Security Remediation Report

## Changes made
| Change | File | Verification |
|---|---|---|
| Body-parser errors mapped to correct HTTP statuses | `backend/src/middleware/errorHandler.ts` | Malformed JSON -> 400 `INVALID_JSON`; oversized body -> 413 `PAYLOAD_TOO_LARGE` |
| Tracked environment file removed from Git | `backend/backend.env`, `backend/.gitignore` | `git ls-files` shows no tracked env/secret files |

## Verification
- Backend TypeScript: PASS.
- Backend suite: **476/476 passed** after the fix.
- Frontend E2E (Playwright): 20/20 passed in the last full run; no frontend code was changed.
- Live security probes: 41 checks; the two fixed findings retested as PASS.
- Retest evidence: `RETEST malformed JSON: status=400 code=INVALID_JSON`; `RETEST oversized body: status=413 code=PAYLOAD_TOO_LARGE`; CORS foreign origin never allowed.

## Remaining issues
1. Rotate the PostgreSQL password exposed in Git history (SEC-01).
2. Upgrade Prisma and dev dependencies when compatible (SEC-05, SEC-06).
3. Move rate limiting to a shared store if the app is scaled (SEC-07).

No business rules, UI, or agreed password policy were changed.
