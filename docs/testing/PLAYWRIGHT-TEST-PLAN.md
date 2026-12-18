# Playwright E2E Test Plan

## Scope
End-to-end verification of INU CampServe in Chromium against the running Vite frontend and Express API with PostgreSQL.

## Architecture
- `frontend/playwright.config.ts`: four viewport projects.
  - `desktop-1440x900` runs everything except tests tagged `@responsive`.
  - `laptop-1366x768`, `tablet-1024x768`, `mobile-390x844` run only `@responsive` tests.
- `frontend/e2e/fixtures/auth.ts`: shared `login`/`logout` helpers. Accounts come only from the `E2E_ACCOUNTS` environment variable; no credentials are stored in source.
- Specs: `auth/`, `role-permissions/`, `dashboards/`, `profiles/`, `password-recovery/`, `admin-modules/`, `responsive/`.

## Selector conventions
Prefer accessible roles and labels (for example the status region for confirmations) over brittle text matching.

## Roles
SYSTEM_ADMIN, STUDENT, INSTRUCTOR, ADMIN_STAFF, COORDINATOR, TECHNICIAN, SUPERVISOR, MANAGEMENT.

## Execution strategy
1. Backend and frontend running; database migrated and seeded.
2. Isolated E2E environment: backend started with a raised login limit (`AUTH_RATE_LIMIT_MAX=1000`) for the test run only. Production configuration is unchanged.
3. `E2E_ACCOUNTS` supplied in the shell, then `npx playwright test`.

## Commands
```powershell
cd frontend
npm install
npx playwright install chromium
$env:E2E_ACCOUNTS='[...]'
npx playwright test
npx playwright test e2e/auth/auth.spec.ts
npx playwright test --headed
npx playwright show-report
npx playwright show-trace test-results\<test>\trace.zip
```
