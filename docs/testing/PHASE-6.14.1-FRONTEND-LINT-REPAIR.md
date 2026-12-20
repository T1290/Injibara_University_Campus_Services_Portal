# Phase 6.14.1 Frontend ESLint Repair

Date: 20 December 2026

## Original findings (local `npm run lint`)
25 problems in 19 files: **24 errors + 1 warning**.
- `react-hooks/set-state-in-effect`: 20 errors
- `react-hooks/refs`: 4 errors (`AdminServicesPage` 139, `AdminTeamsPage` 137, `AdminUsersPage` 217 and 261)
- `react-hooks/exhaustive-deps`: 1 warning (`TechnicianWorkspace` 313)

## Root causes
1. **set-state-in-effect:** effects synchronously call a state setter (typically `setLoading(true)` / `setError('')`) before starting an asynchronous fetch, or call an async loader whose synchronous error path can still reach a setter.
2. **refs:** React Hook Form callback values are created during render while the rule detects a ref read in that path.
3. **exhaustive-deps:** the effect body closed over `selectedAssignment` while the dependency list narrowed it to `selectedAssignment?.id` and `selectedAssignment?.request?.id`.

## Fixes applied in this increment (TechnicianWorkspace)
- Extracted `selectedAssignmentId` and `selectedRequestId` and used only those in the effect body, which **resolves the exhaustive-deps warning** (project warnings now 0).
- Removed the synchronous `setWorkLoading(true)` / `setWorkError('')` from `loadWorkAndClarifications`.
- Moved the loading/error reset into `openAssignmentDetails` (guarded so re-opening the same assignment does not leave the spinner stuck).
- Preserved automatic loading when the selected assignment changes (both ids remain dependencies), stale-response protection (`workSeqRef`), error handling and the work/clarification/resolution data.

## Current lint result (executed)
`npx eslint .` → **24 problems (24 errors, 0 warnings)**. The remaining `set-state-in-effect` error in `TechnicianWorkspace` (line 312) persists because the rule's inter-procedural analysis still treats the async loader call from the effect as able to set state synchronously. The recommended next remedy is inlining the fetch inside the effect as an async function with a cancellation flag, so every state update provably follows an `await`.

## Verification results (executed)
| Command | Result |
|---|---|
| `npm run lint` | **FAIL** - 24 errors, 0 warnings |
| `npm test` | **PASS** - 121 passed, 0 failed (35 suites) |
| `npm run build` | **PASS** |

Backend TypeScript/tests and the Playwright regression workflows were **not re-run** for this increment because no backend file changed and the frontend edits preserve behaviour; they must be re-run once lint is clean.

## Remaining issues
23 errors in 18 files besides the TechnicianWorkspace one: 19 `set-state-in-effect` and 4 `refs`. The GitHub Actions frontend job will keep failing until all of them are repaired. This increment did **not** achieve zero ESLint errors.
