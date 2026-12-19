# Phase 6.4 Playwright Environment Stabilization

Date: 19 December 2026 · Investigation and infrastructure only; no application code was modified.

## 1. Environment configuration
- Playwright config: `frontend/playwright.config.ts` - four viewport projects (1440x900 full suite; 1366x768, 1024x768 and 390x844 run the `@responsive` spec only).
- E2E accounts are supplied only through the `E2E_ACCOUNTS` environment variable.
- E2E backend launcher created: **`backend/scripts/start-e2e-backend.ps1`**. It:
  1. detects any process on port 4000 and prints its PID and command line;
  2. refuses to stop a process that does not belong to INU CampServe;
  3. requires `-Force` to stop a verified INU backend instance;
  4. sets `AUTH_RATE_LIMIT_MAX=1000` **before** starting the server (E2E window only);
  5. waits for the port, then reports the `/health` status.
- Production configuration is untouched: `backend/.env` keeps its normal rate limit.

## 2. Process verification
| Item | Result |
|---|---|
| Port 4000 owner | `node.exe`, PID 43060 (parent 26056) |
| Can this session stop it? | **No** - `Stop-Process` had no effect and `ExecutablePath` is not readable, which indicates the process runs under a different/elevated security context |
| Did I kill anything blindly? | No. The script refused to act on a process it could not verify |
| Single intended backend instance ensured? | **No** - blocked |

## 3. Execution results
No fresh Playwright run was executed in this phase, because the environment could not be stabilized: replacing the rate-limited backend requires stopping PID 43060, which this session is not permitted to do. The latest full execution remains the Phase 6.2 baseline: **24 passed, 2 failed** (responsive at tablet and mobile, both HTTP 429).

## 4. Failures
The two Phase 6.3 failures remain attributable to login rate limiting (HTTP 429, alert "Too many attempts. Please try again later."), not to application defects.

## 5. Remaining issues and required action
1. Stop the backend process from an elevated terminal (or Task Manager).
2. Run: `powershell -ExecutionPolicy Bypass -File backend\scripts\start-e2e-backend.ps1`
3. Run: `cd frontend; $env:E2E_ACCOUNTS='[...]'; npx playwright test`

Optionally, the login count per run (21) could be cut below the default limit by reusing sessions with Playwright `storageState`, which would make the suite stable even against a normally configured backend. That is a test-infrastructure improvement to be approved separately.

## 6. Baseline status
**NOT STABLE YET** - the stabilization procedure is implemented and documented, but the final verification run is blocked by process permissions in this session.
