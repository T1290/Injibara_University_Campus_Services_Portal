# Phase 6.4.2 Secure Playwright Account Configuration

Date: 19 December 2026 · No application code, account or database record was modified.

## 1. Implementation

| File | Change |
|---|---|
| `frontend/e2e/fixtures/accounts.ts` | **New.** Loads the E2E accounts from `E2E_ACCOUNTS` (takes precedence) or `e2e-accounts.local.json`, validates the structure and the eight required roles, exposes `accountFor` and a credential-free `safeSummary`. |
| `frontend/e2e/fixtures/auth.ts` | Re-exports the loader/`accountFor` (specs keep importing from the same place) and keeps the `login`/`logout` helpers and the `accounts` fixture. |
| `frontend/e2e/fixtures/validate-accounts.ts` | **New.** Local validator that prints only the role list and masked email identities. |
| `frontend/e2e-accounts.local.json` | **New local file** with the eight role accounts (never committed). |
| `.gitignore` | Added `e2e-accounts.local.json`. |

Loading order: `E2E_ACCOUNTS` environment variable → `e2e-accounts.local.json` → no configuration (tests skip with the existing guard).

## 2. Validation rules
- The configuration must be a JSON array of objects with non-empty string fields `role`, `name`, `email`, `password`.
- Duplicate roles are rejected.
- All eight roles are required: SYSTEM_ADMIN, STUDENT, INSTRUCTOR, ADMIN_STAFF, COORDINATOR, TECHNICIAN, SUPERVISOR, MANAGEMENT.
- Malformed JSON, a non-array value, a missing field or a missing role raises a clear error that names only the field or role - never a value.

## 3. Security checks
| Check | Result |
|---|---|
| Credentials in source code | None (loader reads env/file only) |
| Local file tracked by Git | No - `git check-ignore` confirms it is ignored |
| Passwords printed by validator | No - output contains roles and masked emails only (`e***@inu.edu.et`) |
| Accounts created/modified | None |
| Fail-closed test database guard | Preserved (untouched) |
| Production auth / rate-limit settings | Unchanged |

## 4. Validation results (executed)
| Case | Result |
|---|---|
| Local file, all roles present | `OK: 8 accounts loaded; all 8 required roles present.` |
| Malformed JSON | `INVALID CONFIGURATION: E2E account configuration is not valid JSON...` |
| Missing roles | `INVALID CONFIGURATION: E2E account configuration is missing roles: SYSTEM_ADMIN, INSTRUCTOR, ...` |

A UTF-8 BOM written by Windows PowerShell initially made the JSON invalid; the local file is now written without a BOM (verified: first bytes `91,10,32`).

## 5. Exact command to run Playwright
```powershell
cd "C:\Users\tutma\Desktop\INU CampServe\Injibara_University_Campus_Services_Portal\frontend"
npx playwright test
```
The accounts are read automatically from `e2e-accounts.local.json`. To validate the configuration first:
```powershell
& "..\backend\node_modules\.bin\tsx.cmd" e2e\fixtures\validate-accounts.ts
```
The full suite was not executed in this phase, per the instruction to validate the configuration safely first.

## 6. Path-resolution fix (review follow-up)

**Problem:** the loader resolved `e2e-accounts.local.json` against the terminal's working directory, so running the validator from the repository root reported `NO CONFIGURATION`.

**Fix (`frontend/e2e/fixtures/accounts.ts`):**
- `resolveFrontendDir()` checks the current directory and its `frontend/` child for `playwright.config.ts`, returning the frontend project directory regardless of where the command runs.
- `resolveAccountsFilePath()` joins that directory with `e2e-accounts.local.json`.
- BOM handling moved into the loader: `JSON.parse(raw.replace(/^\uFEFF/, ""))`.
- `E2E_ACCOUNTS` precedence, structural validation, the eight-role check and duplicate-role rejection are unchanged.

**Validation results (executed):**
| Case | Result |
|---|---|
| Run from `frontend/` | `OK: 8 accounts loaded; all 8 required roles present.` |
| Run from the repository root | `OK: 8 accounts loaded; all 8 required roles present.` |
| BOM-prefixed configuration via `E2E_ACCOUNTS` | Reaches role validation (`missing roles: …`) instead of a JSON error, proving the BOM is stripped |

The existing account file was not recreated or modified, no database record or authentication behaviour was touched, and the file remains Git-ignored.
