# Phase 6.4.1 Skipped Test Investigation

Date: 19 December 2026 · Investigation only; nothing was modified.

## 1. The 21 skipped tests and their reasons

Every skipped test uses the same guard: `test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured")`.

| File | Line | Tests skipped | Reason |
|---|---|---|---|
| `e2e/role-permissions/roles.spec.ts` | 17 (inside the 8-role loop) | 8 | No E2E accounts |
| `e2e/role-permissions/roles.spec.ts` | 35 | 1 (non-admin access test) | No E2E accounts |
| `e2e/auth/auth.spec.ts` | 5 | 1 (valid login) | No E2E accounts |
| `e2e/auth/auth.spec.ts` | 16 | 1 (invalid password) | No E2E accounts |
| `e2e/auth/auth.spec.ts` | 50 | 1 (logout) | No E2E accounts |
| `e2e/dashboards/admin-dashboard.spec.ts` | 5 | 1 | No E2E accounts |
| `e2e/dashboards/admin-dashboard.spec.ts` | 15 | 1 | No E2E accounts |
| `e2e/profiles/profile.spec.ts` | 5 | 1 | No E2E accounts |
| `e2e/profiles/profile.spec.ts` | 23 | 1 | No E2E accounts |
| `e2e/profiles/profile.spec.ts` | 32 | 1 | No E2E accounts |
| `e2e/admin-modules/admin-modules.spec.ts` | 5 | 1 | No E2E accounts |
| `e2e/responsive/responsive.spec.ts` | 5 (× 3 viewport projects) | 3 | No E2E accounts |
| **Total** | | **21** | |

The 5 executed tests are the ones that need no account: empty-credential validation, password visibility toggle, unauthenticated redirect (auth spec) and the two Forgot Password UI tests.

## 2. How E2E_ACCOUNTS is loaded
`e2e/fixtures/auth.ts`:
```ts
const raw = process.env.E2E_ACCOUNTS;
if (!raw) return [];
const parsed = JSON.parse(raw);
```
The accounts are provided only through the environment variable - no credentials live in source. When the variable is absent (or empty), the fixture returns an empty array and every account-dependent test skips.

## 3. Is E2E_ACCOUNTS configured correctly?
**No, in the run that produced 26 discovered / 5 passed / 21 skipped.** The variable was not present in that shell. The eight role accounts themselves exist in the database and were verified in earlier runs.

## 4. Root cause
**Missing test configuration (environment variable not set)**, not an application defect and not a defect in the skip logic. The skips are intentional guards so that tests fail safe instead of attempting logins with missing credentials. The proof is exact: the skipped set equals precisely the tests that call `accounts.length`, and the executed set equals precisely the tests that do not.

## 5. Safest recommended corrective action
1. Set the accounts before the run (JSON array of `{role,name,email,password}` for the 8 roles), e.g. `$env:E2E_ACCOUNTS = Get-Content .\e2e-accounts.local.json -Raw` with the file gitignored - never commit credentials.
2. Ensure a single E2E backend instance (`backend/scripts/start-e2e-backend.ps1`, Phase 6.4).
3. Re-run `npx playwright test` and expect 26 executions instead of 21 skips.
4. Optional: make the fixture fail loudly with a clear message when `E2E_ACCOUNTS` is invalid JSON (it already skips safely when absent).

No fix was implemented, per the investigation-only instruction.
