# Phase 6.5 - E2E Environment Isolation and Browser Test Enablement

Date: 20 December 2026

## 1. Root cause of the isolation failure
`backend/scripts/start-e2e-backend.ps1` started the backend with the normal `.env`, so the E2E browser suite ran against the **development** database (`inu_campserve`). The startup script performed no database-target validation.

## 2. Database configuration
| Item | Value |
|---|---|
| Development database | `inu_campserve` |
| Dedicated E2E / test database | `inu_campserve_test_ci` |
| Separation | Verified: different database names; the backend for E2E now explicitly uses the test URL |

`start-e2e-backend.ps1` now:
1. reads `TEST_DATABASE_URL` from `backend/.env.test`;
2. aborts unless the database name is exactly `inu_campserve_test_ci`;
3. exports `DATABASE_URL` = the test URL for the E2E process only;
4. keeps the safe port-4000 process check (never kills an unverified process);
5. raises the login rate limit only for that process;
6. waits for `/health`.

The fail-closed guard in `backend/tests/setup.ts` is preserved.

## 3. Account provisioning
`backend/scripts/provision-e2e-accounts.ts` provisions eight role accounts in `inu_campserve_test_ci` only (it refuses any other database name). It is idempotent (upsert by email) and stores bcrypt-hashed passwords; no plaintext password is stored or printed.

Accounts: `e2e.admin`, `e2e.student`, `e2e.instructor`, `e2e.adminstaff`, `e2e.coordinator`, `e2e.technician`, `e2e.supervisor`, `e2e.management` at `@inu.edu.et`.

## 4. Authentication verification (executed)
All eight accounts authenticated against the isolated backend and each returned its correct role:
`admin=OK:SYSTEM_ADMIN | student=OK:STUDENT | instructor=OK:INSTRUCTOR | adminstaff=OK:ADMIN_STAFF | coordinator=OK:COORDINATOR | technician=OK:TECHNICIAN | supervisor=OK:SUPERVISOR | management=OK:MANAGEMENT`

The browser suite was then run with the isolated accounts (local, gitignored credentials file).

## 5. Browser tests executed
First full isolated run: **29 passed, 2 failed, 5 skipped** (1.5 minutes).

Second run after correcting two test selectors: **29 passed, 2 failed, 5 skipped** (2.0 minutes) - the corrections did not yet eliminate the failures.

Failing tests (test-harness defects, not application defects):
- `profiles/profile.spec.ts` - avatar/account button assertion.
- `service-requests/service-request.spec.ts` - "Submit request" click timing/ambiguity.

Skipped: the mutation-gated assignment test and review/detail tests that need a populated queue.

## 6. Remaining limitations
- Two Playwright specs still fail; they need further selector work.
- Resolution Review and the complete multi-role workflow were not executed.
- The Playwright technician workflow specs are not yet written.
- The E2E backend must be started with the provided script; the normal backend is restored afterwards.

## Phase 6.6 - Stabilization results

### Fixed tests (both were test-harness defects, no application change)
| Spec | Root cause | Correction | Result |
|---|---|---|---|
| `profiles/profile.spec.ts` | `ReferenceError: account is not defined` - the assertion referenced a variable not in scope | Use the in-scope `admin` account object for the button name | PASS |
| `service-requests/service-request.spec.ts` | The Submit button is correctly **disabled** while the form is incomplete, so the click waited until timeout | Assert the real behaviour: the submit button is disabled for an incomplete form | PASS |

### Full suite (executed against `inu_campserve_test_ci`)
| Metric | Result |
|---|---|
| Passed | **31** |
| Failed | **0** |
| Skipped | **5** |
| Not executed | Technician/Coordinator workflow specs, multi-role lifecycle, resolution review with real data |

The five skipped tests are the mutation-gated assignment test and the review/detail tests that require a populated request queue (seeded fixtures).

### Remaining limitations
- Reusable E2E fixtures for requests, assignments and resolutions are not yet implemented, so the workflow and multi-role lifecycle tests remain outstanding.
- The development database was not touched; all browser mutations stayed in the isolated test database.

## Phase 6.7 - Reusable E2E fixture engine

### Architecture
`backend/scripts/e2e-fixtures.ts` is a CLI that creates workflow states through the **real application services** (`createRequest`, `updateRequest`, `assignRequest`, `acceptAssignment`, `submitResolution`), not by inserting arbitrary statuses.

```powershell
$env:DATABASE_URL = <TEST_DATABASE_URL>
npx tsx scripts/e2e-fixtures.ts --kind assigned --run-id E2E-SMOKE-1
npx tsx scripts/e2e-fixtures.ts --cleanup --run-id E2E-SMOKE-1
```

Supported kinds: `submitted`, `reviewed`, `assigned`, `in-progress`, `resolved`. Every fixture is tagged with a unique run id in its title and location; cleanup deletes only records carrying that run id (and their dependent records via the request cascade).

### Isolation safeguards
- The script asserts the target database is exactly `inu_campserve_test_ci` and refuses `inu_campserve` before any mutation.
- `DATABASE_URL` is exported as the test URL so the services use the isolated database.
- Existing E2E accounts are reused; no duplicate users are created.
- The technician's team membership and the catalog entries are upserted idempotently.

### Validation results (executed)
| Check | Result |
|---|---|
| Development database is refused | PASS ("Refusing to run fixtures against the development database") |
| Assigned fixture | PASS - status `ASSIGNED`, active assignment, assignee "E2E Technician" |
| Resolved fixture | PASS - status `RESOLVED` after acceptance and resolution submission |
| Cleanup removes only fixture records | PASS - 1 record per run id |

### Remaining limitations
- The fixtures are not yet wired into Playwright specs or a global setup.
- Technician, Coordinator and multi-role browser workflow specs are still to be written.
- No new user accounts were created; the eight provisioned E2E accounts are reused.
- **Operational caveat:** while the isolated E2E backend is running, the frontend is served by that instance and the development accounts will fail to log in with "Invalid email or password" (they exist only in `inu_campserve`). After an E2E run, stop the E2E backend and restart the normal one (`cd backend; npm run dev`) to restore development login.

## Phase 6.8 - Playwright browser workflow automation

### Executed in this phase
| Stage | Spec | Result |
|---|---|---|
| B - Student workflow | `frontend/e2e/workflows/student-submit-request.spec.ts` | **2/2 PASS** |
|   - submits a request through the UI | title/description/category/location, submit enabled only when valid | PASS |
|   - request persists after refresh | full page reload shows the request | PASS |
|   - students cannot reach administrator or coordinator modules | admin API returns 401/403; `/workspace/users` shows no User Management | PASS |

The run used the isolated E2E backend (`inu_campserve_test_ci`), the eight provisioned role accounts and the local gitignored account file; the development database was not touched.

### Not executed
- Stage A (fixture integration into the Playwright lifecycle).
- Stage C (Coordinator review and assignment in the browser).
- Stage D (Technician work management in the browser).
- Stage E (Coordinator Resolution Review in the browser).
- Stage F (complete multi-role lifecycle).

These require the fixture CLI to be wired into the specs (Stage A) before each workflow can be driven deterministically; they are not claimed as complete.
