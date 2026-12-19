# Phase 6.3 Playwright Login Failure Investigation

Investigation date: 19 December 2026 · Investigation only; no application code was modified.

## 1. Exact alert message
**"Too many attempts. Please try again later."**

## 2. Trace findings
Traces from the failed runs (`frontend/test-results/responsive-*`) were extracted and searched:
- The sign-in form is present and the Sign In click is performed.
- After submission the alert element appears with "Too many attempts. Please try again later."
- "Too Many Requests" also appears in the captured page/response text.
- There is no DOM or layout anomaly attributable to the tablet/mobile widths.

## 3. Network request findings
| Request | Result |
|---|---|
| `POST /api/v1/auth/login` (tablet/mobile, after the click) | **HTTP 429 Too Many Requests** |
| `POST /api/v1/auth/login` (earlier logins in the run) | HTTP 200 OK |

The response seen by the trace is a rate-limit rejection (`Retry-After` set by the limiter), not a credential or CORS failure.

## 4. Backend log findings
The rate-limit rejection is recorded in the response itself (429), so it is directly evidenced. The in-memory limiter state is per backend process: the instance serving this run had already consumed its login budget across the desktop and laptop tests before the tablet and mobile tests ran. The backend log for that exact window is not retained, so I rely on the trace evidence rather than speculation.

## 5. Desktop versus tablet/mobile comparison
- Same account, same form, same selectors, same click.
- Desktop and laptop tests ran first and succeeded (HTTP 200).
- Tablet and mobile tests ran last and received HTTP 429.
- No viewport-specific DOM or event-handler difference was found in the traces.

## 6. Proven root cause
**Test environment issue - login rate limiting.**

The limiter in `backend/src/middleware/rateLimit.ts` is in-memory and per process (accepted risk SEC-07). The run exhausted the allowed number of login attempts in the configured window before the last two viewport tests. The intended raised limit for the E2E window did not take effect for the requests, most likely because an already-running backend instance held port 4000 and served the requests (the same `EADDRINUSE` situation observed earlier in this session).

This is **not** a frontend defect, a backend defect, or a test-automation defect. Password authentication and RBAC are unaffected.

## 7. Recommended correction
- Ensure exactly one backend instance is running before the E2E run and that it was started with the test rate-limit configuration (or restart it immediately before the run so the in-memory window is empty).
- Alternatively, wait for the 15-minute limiter window to expire before re-running.
- No change to production rate limits is recommended.

## 8. Files that would need modification
None in the application. Only the test-run procedure (backend lifecycle before Playwright) needs adjustment. If repeatable local runs remain painful, the previously accepted SEC-07 limitation could be addressed later with a shared limiter store, but that is out of scope for this phase.
