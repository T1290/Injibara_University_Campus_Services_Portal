# Phase 7.2.3 - GitHub Actions Frontend Test Discovery Repair

Base commit: `f8e401881756d83455f980aef67841dc6e5e55b6`.

Status: repair implemented and verified locally; **not committed or pushed**
(awaiting approval). No deployment and no database change was performed.

## Root cause

`frontend/package.json` ran `node --test tests`, passing the directory as a path
argument. Support for directory arguments in the Node test runner depends on the
Node.js major version:

- Local Node **v26.13.1** accepts a directory and discovers the tests → 121 pass.
- CI (`.github/workflows/ci.yml`, `node-version: 22`) runs Node **22**, which
  treats `tests` as a module to load → `Cannot find module .../frontend/tests`
  (`MODULE_NOT_FOUND`, `ERR_TEST_FAILURE`).

This was reproduced exactly on Windows with the official Node 22 binary:

```
npx -y node@22 --test tests
# Error: Cannot find module '...\\frontend\\tests'
# not ok 1 - tests
```

The test files themselves are present, tracked and correct - this was purely a
test-runner path/version issue.

## Investigation results

| Step | Finding |
|---|---|
| 1. `frontend/package.json` | `"test": "node --test tests"` |
| 2. Frontend structure | `src/`, `tests/`, `e2e/`, `public/`, `dist/`, plus tooling folders |
| 3. Test locations | 13 files in `frontend/tests/*.test.mjs` (35 suites, 121 tests) |
| 4. Local discovery | Node 26 expands the `tests` directory and runs all 13 files |
| 5. Git exclusion | All 13 files are tracked (`git ls-files tests`); none ignored or missing from the pushed commit |
| 6. Local vs CI | Identical files; the only difference is the Node major version (26 vs 22) |
| 7. Correct command | `node --test` (default discovery) - no path argument, no shell glob, no path separator |

## Repair

- **File changed:** `frontend/package.json`
- **Exact change:** `"test": "node --test tests"` → `"test": "node --test"`
- No tests were created, moved, deleted or disabled. No dependency was added.
  Application code is untouched.

Default discovery in Node 22 searches the project recursively for the standard
test naming conventions (`*.test.mjs` etc.) and excludes `node_modules`, so it
finds exactly the same 13 files and no others (verified count: 121, identical to
the previous local run).

## Verification

| Check | Command | Result |
|---|---|---|
| Frontend tests (local Node 26) | `npm test` | **PASS** - 121 tests, 121 pass, 0 fail |
| Frontend tests (CI Node 22 parity) | `npx -y node@22 --test` | **PASS** - 121 tests, 121 pass, 0 fail |
| Explicit-glob alternative (not used) | `npx -y node@22 --test "tests/*.test.mjs"` | **PASS** - 121 tests |
| ESLint | `npm run lint` | **PASS** - 0 errors, 0 warnings |
| Production build | `npm run build` | **PASS** |
| Linux execution | - | **NOT EXECUTED** - no WSL/Linux environment on this machine |
| GitHub Actions run | - | **NOT EXECUTED** - requires the commit to be pushed (approval needed) |

Cross-platform reasoning for Linux: the new command passes no path, glob or
separator to Node, so there is nothing for `sh`/`cmd`/PowerShell to expand
differently. Node performs the discovery itself, identically on both platforms.
The CI run on Linux will confirm this after the change is pushed.

## Git state

```
M frontend/package.json

-    "test": "node --test tests"
+    "test": "node --test"
```

Nothing has been staged, committed or pushed.
