# Phase 6.2 Automated Testing Baseline Report

Execution date: 19 December 2026

All results below were **freshly executed** in this phase (no historical results reused).

## 1. Git status
Before: 7 changed entries - modified `backend/.env.example`, `backend/tests/setup.ts`, `backend/tsconfig.json`; untracked `backend-reconstruction/`, `backend/scripts/pg-password-recovery.ps1`, `docs/api-testing/API-VERIFICATION-MATRIX.md`, `docs/testing/QA-AUDIT.md`.
After: unchanged application files; only this report was added (`docs/testing/PHASE-6.2-BASELINE-REPORT.md`). No source file was modified in this phase.

## 2. Database safety
| Check | Result |
|---|---|
| `TEST_DATABASE_URL` target | `inu_campserve_test_ci` |
| Is it the development database? | **No** (`inu_campserve` rejected by the fail-closed guard) |
| Fail-closed guard in `tests/setup.ts` | Preserved |
| Test database migration status | Up to date |
| Development database touched? | No |

## 3. Backend test results (fresh)
| Check | Result |
|---|---|
| `tsc --noEmit` | PASS (no errors) |
| `tsc -p tsconfig.test.json` | PASS (no errors) |
| Vitest | **PASS - 476/476 tests, 36/36 files** (61 s) |

## 4. Frontend test results (fresh)
| Check | Result |
|---|---|
| Node test runner | **PASS - 121 tests, 121 pass, 0 fail** (35 suites) |

## 5. Playwright results by viewport (fresh)
| Project | Result |
|---|---|
| desktop-1440x900 (23 tests) | PASS |
| laptop-1366x768 (responsive) | PASS |
| tablet-1024x768 (responsive) | **FAIL** |
| mobile-390x844 (responsive) | **FAIL** |
| Overall | **24 passed, 2 failed** (2.3 min) |

### Failure details
- Test: `responsive.spec.ts` - "dashboard, navigation and profile fit the viewport".
- Error: `TimeoutError: page.waitForURL: Timeout 25000ms exceeded` waiting for `**/workspace`.
- Evidence: the page snapshot shows the sign-in form still displayed with an **alert** element after clicking Sign In - the login was rejected at these two viewports, although the same account logs in successfully at desktop and laptop widths.
- Classification: **UNRESOLVED** - the alert text was not captured in the evidence, so I do not claim an application defect or an environment cause. The desktop project passing with the same account suggests a viewport-specific or rate-limit-related condition.
- Recommended investigation: open the saved trace (`frontend/test-results/.../trace.zip`) and read the alert message; verify the login rate-limit window of the backend instance used for the run.

## 6. TypeScript and lint results
| Check | Result |
|---|---|
| Backend TypeScript (src) | PASS |
| Backend TypeScript (tests) | PASS |
| Frontend ESLint | **24 errors, 1 warning** (pre-existing, untouched files, strict config) |

## 7. Build results
| Check | Result |
|---|---|
| Frontend production build | **PASS** (`vite build`) |

## 8. Failed and skipped tests
- Failed: 2 Playwright responsive tests (tablet, mobile).
- Skipped: 0 in this run.

## 9. Database safety verification
Integration tests ran only against `inu_campserve_test_ci`; the development database was not read or written by the suites. No migrations or seeds were run in this phase.

## 10. Identified defects and recommendations
1. **Open:** responsive login failure at 1024x768 and 390x844 - investigate the alert text from the trace before any code change.
2. **Pre-existing:** 24 frontend lint errors under the strict ESLint configuration.
3. **Recommended:** configure coverage reporting to complete the baseline.
