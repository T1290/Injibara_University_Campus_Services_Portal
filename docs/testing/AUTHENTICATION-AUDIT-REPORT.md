# INU CampServe - Complete Login Authentication Audit

Date: 21 December 2026. Read-only audit plus the already-prepared CORS fix.
No database records, accounts, passwords, roles or JWT settings were changed.
No secret value appears in this report.

## 1. Supported user roles discovered

Eight role codes exist in `backend/src/constants/roles.ts` and
`frontend/src/utils/roleRouting.js`:

| Role code | Display name | Workspace |
|---|---|---|
| `STUDENT` | Student | `StudentWorkspace` (requester) |
| `INSTRUCTOR` | Instructor / Academic Staff | `StudentWorkspace` (requester) |
| `ADMIN_STAFF` | Administrative Staff | `StudentWorkspace` (requester) |
| `COORDINATOR` | Service Desk Coordinator | `CoordinatorWorkspace` |
| `TECHNICIAN` | Service Technician | `TechnicianWorkspace` |
| `SUPERVISOR` | Service Supervisor | `SupervisorWorkspace` |
| `MANAGEMENT` | University Management | `ManagementWorkspace` |
| `SYSTEM_ADMIN` | System Administrator | `AdminLayout` (admin dashboard) |

No role was invented or changed.

## 2. Login endpoint and authentication flow

1. `POST /api/v1/auth/login` with `{ identifier, password }` (the frontend
   sends the university email as `identifier`).
2. Zod validates the payload; the identifier is trimmed.
3. `userRepository.findByEmailWithRoles` loads the user with **active** roles.
4. `bcrypt.compare` verifies the password; an unknown account compares against
   a dummy hash to reduce timing-based enumeration.
5. Rejections: `401 INVALID_CREDENTIALS`, `403 ACCOUNT_INACTIVE`,
   `403 TEMPORARY_PASSWORD_EXPIRED`.
6. On success: `lastLoginAt` update + audit entries in one transaction, then a
   JWT access token (`sub`, `ver`, issuer `inu-campserve`, audience
   `inu-campserve-web`, default 1 day) and a safe user profile with roles.
7. The frontend stores the token in `sessionStorage`, restores the session via
   `GET /auth/me`, and resolves the active workspace role from the profile.
8. `POST /auth/logout` increments `tokenVersion`, revoking the token.
9. Route guards: `ProtectedRoute` (authentication, forced password change) and
   `RoleProtectedRoute` (role set + active role). The backend independently
   enforces roles/permissions on every route.

## 3. Problems discovered

| ID | Problem | Severity |
|---|---|---|
| P1 | Production CORS returned `Access-Control-Allow-Origin: http://localhost:5173`, blocking the Vercel origin. `CORS_ORIGIN` was a single string defaulting to localhost. | **Critical (production login)** |
| P2 | The login validator accepts a "CampServe ID" and its error text mentions one, but `auth.service.login` only looks up by email. The UI labels the field "University Email", so no legitimate user is blocked. | Low |
| P3 | The E2E accounts in the isolated test database disappear after backend test runs, so Playwright must re-provision them. | Low (environment) |
| P4 | `ADMIN_WORKSPACE_PREFIXES` in `roleRouting.js` omits `/workspace/services` and `/workspace/password-recovery`, so an admin deep link to those pages is redirected to `/workspace` instead of the requested page. | Low |
| P5 | The Render backend was unreachable from the audit environment (two attempts, timeout), so production behavior could not be measured. | Blocked |
| P6 | Auth rate limiting is in-memory (per process), from the earlier deployment audit. | Medium (production ops) |

## 4. Root causes of login failures

- **Production login failure (confirmed):** CORS was configured with a single
  origin whose default is the local development origin. The Render service was
  not serving the Vercel origin, so the browser rejected every API response
  including the login request. The backend itself worked (`/health` responds).
- No other login-failure root cause was found in the code or the development
  database.

## 5. Files modified and reasons

| File | Change | Reason |
|---|---|---|
| `backend/src/config/env.ts` | Added `urlList()`; `corsOrigin: string` became `corsOrigins: string[]` (comma-separated, validated http/https, normalized, de-duplicated). | Support an explicit allowlist without a wildcard. |
| `backend/src/app.ts` | CORS origin is a callback: no `Origin` header allowed; listed origins allowed; everything else gets no CORS headers. `credentials: true` preserved. | Fix P1 securely. |
| `backend/.env.example` | Documents the comma-separated format with a production example. | Operator guidance. |
| `backend/tests/unit/cors.test.ts` | New: 6 tests (local origin, Vercel origin, unapproved origin, approved preflight, unapproved preflight, no-Origin request). | Regression coverage. |

No frontend file was modified. No authentication, JWT, authorization, role,
rate-limit or database code was changed. These changes are uncommitted.

## 6. Database issues discovered

Read-only aggregate audit of the development database (no personal data read
out):

- 32 users, all `ACTIVE`, none archived, none suspended.
- Active role assignments: STUDENT 10, ADMIN_STAFF 5, TECHNICIAN 5,
  COORDINATOR 3, SUPERVISOR 3, INSTRUCTOR 3, MANAGEMENT 2, SYSTEM_ADMIN 1.
- 0 active users without an active role; 0 users without any role;
  0 multi-role users.
- 32/32 password hashes are valid bcrypt; 0 invalid.
- 0 blank emails, 0 duplicate email groups, 0 duplicate university-ID groups.
- 0 accounts forced to change password.

No database inconsistency that would block a legitimate user was found. In the
isolated E2E test database, the test accounts had been removed by backend test
runs; they were re-provisioned with the guarded script
(`provision-e2e-accounts.ts`, which refuses any database other than
`inu_campserve_test_ci`).

## 7. Frontend authentication issues

- No blocking defect found: login form validation, token storage, session
  restoration, 401 handling, guards and role dispatch are coherent.
- P4 (admin deep-link prefixes) is a minor routing gap, not an access-control
  issue.
- The bearer token lives in `sessionStorage`, which is readable by JavaScript
  on XSS; this is a documented design trade-off (no cookie flow exists).

## 8. Backend authentication issues

- P1 CORS (fixed in the working tree).
- P2 login identifier mismatch (reported; not changed because supporting a
  CampServe-ID login would change authentication behavior and needs a decision).
- P6 in-memory rate limiter (reported; changing it would alter security
  infrastructure).

## 9. Production configuration issues

| Check | Finding |
|---|---|
| Frontend URL `https://inu-campserve-frontend.vercel.app` | Reachable, HTTP 200. |
| Deployed API origin | The production bundle resolves to `https://inu-campserve-backend.onrender.com` (the localhost string is only the unused fallback). Correct. |
| Backend URL `https://inu-campserve-backend.onrender.com/health` | Unreachable from this environment (timeout on both attempts) - **could not verify**. |
| CORS on Render | The fix is **not deployed**. Render must set `CORS_ORIGIN=http://localhost:5173,https://inu-campserve-frontend.vercel.app` and redeploy. |
| `FRONTEND_URL` | Must be `https://inu-campserve-frontend.vercel.app` for reset links (separate from CORS). |
| HTTPS | Handled by Vercel/Render TLS termination. |
| Cookies | None used; bearer token only, so no cookie/SameSite/CSRF configuration applies. |
| API compatibility | Frontend and backend both use `{ identifier, password }` and `/api/v1`. |

## 10. Test results

### Per-role login and dashboard (Playwright, E2E test database)

`npx playwright test e2e/role-permissions/roles.spec.ts` -> **9 passed**.
Each test logs in through the real UI, asserts `/workspace`, a visible sidebar,
a dashboard heading, and access to `/profile` and `/settings`.

| Role | Status |
|---|---|
| STUDENT | **PASS** |
| INSTRUCTOR | **PASS** |
| ADMIN_STAFF | **PASS** |
| COORDINATOR | **PASS** |
| TECHNICIAN | **PASS** |
| SUPERVISOR | **PASS** |
| MANAGEMENT | **PASS** |
| SYSTEM_ADMIN | **PASS** |
| Non-admin blocked from admin API/modules | **PASS** |
| Production login for every role | **BLOCKED** - CORS fix not deployed; backend unreachable from here |

### Scenarios

| Scenario | Evidence | Status |
|---|---|---|
| A. Correct credentials | 8-role Playwright matrix; backend auth tests | **PASS** |
| B. Incorrect password | `auth.spec.ts` ("invalid password is rejected"); backend auth tests | **PASS** |
| C. Unknown email | backend `auth.test.ts` | **PASS** |
| D. Inactive/suspended account | backend `auth.test.ts` (test-created records only) | **PASS** |
| E. Missing credentials | `auth.spec.ts` ("empty credentials show validation errors"); Zod validator | **PASS** |
| F. Invalid/expired token | backend `auth.test.ts` (malformed token, revoked token) | **PASS** |
| G. Page refresh | frontend unit "refresh restoration" suite; AuthContext `/auth/me` restore. No dedicated E2E refresh test was executed in this pass. | **PASS (logic) / not re-verified end-to-end** |
| H. Logout | `auth.spec.ts` ("logout ends the session"); backend revocation test | **PASS** |
| I. Unauthorized dashboard access | role matrix test 9 (student gets 401/403 from `/admin/users` and no admin UI) | **PASS** |
| J. Multiple users, different roles | 8-role matrix | **PASS** |
| K. Production deployment | Frontend reachable and correctly configured; backend unreachable from audit environment | **BLOCKED** |

### Automated suites executed

| Suite | Result |
|---|---|
| Backend `npm test` | **PASS** - 483 tests, 37 files |
| Backend `npm run typecheck` | **PASS** |
| Backend `npm run typecheck:test` | **PASS** |
| CORS tests | **PASS** - 6/6 |
| Frontend `npm test` | **PASS** - 121 tests |
| Frontend `npm run lint` | **PASS** - 0 errors, 0 warnings (last run in this session) |
| Frontend `npm run build` | **PASS** (last run in this session) |
| Playwright `roles.spec.ts` | **PASS** - 9/9 |
| Playwright `auth.spec.ts` | **PASS** - 6/6 |
| Playwright `student-submit-request.spec.ts` | 1 passed (authorization), 1 failed at a disabled category select because the test database lacked catalog data - not an authentication failure |

## 11. Remaining issues requiring manual intervention

1. **Deploy the CORS fix:** set `CORS_ORIGIN` on Render and redeploy, then
   retry production login for every role. This is the only confirmed cause of
   the production login failure.
2. **Set `FRONTEND_URL`** to the production frontend origin for reset links.
3. **Verify production** after deployment (backend reachable, preflight returns
   the Vercel origin, each role logs in).
4. Decide whether login should accept a CampServe ID (P2) - this would change
   authentication behavior and needs approval.
5. Consider a shared rate-limit store (P6) if the backend scales beyond one
   instance.
6. Attach the Render persistent disk (approved in Phase 7.1) before relying on
   uploads in production.

No commit or push was made. The CORS changes and this report are uncommitted.
