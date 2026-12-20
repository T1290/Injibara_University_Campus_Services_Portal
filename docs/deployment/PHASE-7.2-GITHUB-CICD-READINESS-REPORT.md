# Phase 7.2 - GitHub and CI/CD Deployment Preparation

Read-only preparation report. No GitHub setting, workflow, branch, commit,
push, deployment or database was changed. Secret **values** are never shown -
only variable names and purposes.

Repository: `https://github.com/T1290/Injibara_University_Campus_Services_Portal.git`
(`origin`), default branch `main`.

## Task result matrix

| # | Task | Result |
|---|---|---|
| 1 | Inspect branch, remote, history, working tree | **PASS** |
| 2 | Preserve uncommitted changes | **PASS** - nothing was modified in this phase |
| 3 | Verify `.gitignore` covers env files, account files, secrets, uploads | **PASS** |
| 4 | Inspect GitHub Actions workflows | **PASS** (one workflow inspected) |
| 5 | Verify CI runs backend typecheck/tests and frontend lint/tests/build | **PASS** (present in `ci.yml`); CI execution **NOT EXECUTED** |
| 6 | Identify missing deployment-related checks | **PASS** (gap list below) |
| 7 | Check whether staging secrets can be configured independently | **PASS** (documented); configuration **NOT EXECUTED** |
| 8 | Review Vercel/Render deployability without restructuring | **PASS** (assessment); deployment **NOT EXECUTED** |
| 9 | Document required secret/env names and purposes | **PASS** |
| 10 | Prepare a staging deployment checklist | **PASS** (checklist below); execution **NOT EXECUTED** |

## 1. GitHub repository readiness
- Branch: `main`; local `main` is in sync with `origin/main`
  (`0` ahead / `0` behind as of the last fetch). Repository is not shallow.
- Additional local branch: `backup-before-history-merge` (kept; not touched).
  No tags exist.
- Recent history is intact (latest commits: `40326ca frontend fix`,
  `065fa65 docs(qa): document partial frontend ESLint repair`,
  `447dba7 Frontend ESLint Failure fix`, `5da1f09 Regression Assessment`,
  `fc2df03 test(e2e): ...`).
- Working tree contains **uncommitted work**:
  - 20 modified tracked files (frontend lint repairs, backend package/env
    example, README);
  - untracked: `frontend/vercel.json`, `docs/deployment/`,
    `docs/testing/PHASE-6.14.2-FRONTEND-LINT-COMPLETION-REPORT.md`.
- **Readiness caveat:** a staging deployment triggered from GitHub `main`
  would not include any of this work until it is committed and pushed
  (pending approval).

## 2. Ignore and secret hygiene (verified with `git check-ignore -v`)
| Path | Ignored by | Status |
|---|---|---|
| `backend/.env` | `backend/.gitignore` (`*.env`) | **PASS** |
| `backend/.env.test` | `backend/.gitignore` (`.env.*`) | **PASS** |
| `frontend/e2e-accounts.local.json` | root `.gitignore` | **PASS** |
| `backend/uploads/*` (user files) | `backend/.gitignore` (`uploads/*` + `!uploads/.gitkeep`) | **PASS** |
| `backend/.env.example` | tracked intentionally, contains placeholders only | **PASS** |
| `backend/uploads/.gitkeep` | tracked intentionally | **PASS** |

No `.env` file or credential value is tracked. Observation (no action taken):
`backend/scripts/provision-e2e-accounts.ts` has a test-only default E2E
password fallback that `E2E_PROVISION_PASSWORD` overrides; it is not a
production credential.

## 3. CI workflow status
`.github/workflows/ci.yml` is the only workflow:
- Triggers: push to `main`, pull requests.
- Backend job (Node 22): `npm ci`, `npx prisma generate`, `npm run typecheck`,
  `npm test` with an inline CI-only `JWT_ACCESS_SECRET`.
- Frontend job (Node 22): `npm ci`, `npm run lint`, `npm test`,
  `npm run build`.

Coverage of the required checks is complete (**PASS** by inspection).
Execution is **NOT EXECUTED** in this session; the same commands were run
locally and passed (see Phase 6.14.2 and 7.1 reports). GitHub Actions itself
was not run or observed.

Note: the backend integration suites skip themselves when
`TEST_DATABASE_URL` is absent (fail-closed guard in `backend/tests/setup.ts`).
CI provides no PostgreSQL service, so CI currently exercises unit tests and
skips integration tests.

## 4. Missing deployment-related checks (gaps)
| Priority | Gap | Impact |
|---|---|---|
| High | No deploy workflow or deployment job | Vercel/Render must deploy via their Git integrations or a future workflow |
| High | No staging environment targeting (branch/environment rules) | Every push to `main` would go to production once connected |
| Medium | No PostgreSQL service for backend integration tests | DB-backed regressions are not caught in CI |
| Medium | No Playwright E2E job | Browser workflows verified only locally |
| Medium | No backend production build + start smoke test in CI | The `dist/src/server.js` start path is not continuously verified |
| Medium | No `prisma migrate status` check against staging | Migration drift detected only at deploy time |
| Low | No `permissions:` block or `concurrency` group | Broad default token scope; redundant parallel runs |
| Low | No dependency/security scanning | Vulnerabilities are not surfaced automatically |
| Low | No build artifact upload | Harder to inspect/deploy a specific build |
| Low | Inline CI JWT secret instead of `secrets.*` | Harmless dummy value, but less tidy |

## 5. Secret configuration requirements (names and purposes only)
### GitHub Actions
Currently required: **none** (the workflow uses an inline CI-only dummy secret).
If the gaps above are closed:
| Name | Purpose | Scope |
|---|---|---|
| `TEST_DATABASE_URL` | Dedicated PostgreSQL test database for integration tests | Repository or `staging` environment secret |
| `E2E_ACCOUNTS` | JSON role-account list for Playwright | `staging` environment secret |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Only if deploying Vercel via CLI/API from Actions | `staging` environment |
| `RENDER_API_KEY`, `RENDER_SERVICE_ID` | Only if deploying Render via API from Actions | `staging` environment |

GitHub **Environments** (`staging`, `production`) can hold separate copies of
each secret with required reviewers, so staging credentials never reach
production jobs.

### Vercel (staging project)
| Name | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Staging backend origin (public build-time value, not a secret) |

### Render (staging service)
Names only; values must live in the Render dashboard:
`NODE_ENV`, `PORT` (provided by Render), `API_PREFIX`, `DATABASE_URL`,
`JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `BCRYPT_SALT_ROUNDS`,
`FRONTEND_URL`, `CORS_ORIGIN`, `MAIL_MODE`, `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `UPLOAD_DIR`,
`MAX_UPLOAD_SIZE_BYTES`, `ALLOWED_UPLOAD_MIME_TYPES`,
`AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX`,
`PASSWORD_RESET_TOKEN_TTL_MINUTES`, `PASSWORD_RESET_CODE_TTL_MINUTES`,
`PASSWORD_RESET_CODE_LENGTH`, `TEMPORARY_PASSWORD_TTL_HOURS`,
`SEED_MANIFEST_ACCOUNTS`.

### Staging independence
Yes. Vercel scopes variables per project/environment, Render scopes them per
service, and GitHub Environments scope secrets per environment. Use a separate
Render service, a separate Vercel project/domain and a separate
PostgreSQL database (or Neon branch) for staging. Nothing in the repository
hard-codes a shared production value.

## 6. Vercel and Render against the existing repository
No restructuring is required - the repository is already two independent apps.
- **Vercel:** set Root Directory to `frontend`; build `npm run build`, output
  `dist`; `frontend/vercel.json` provides the SPA rewrite (currently
  **untracked** and must be committed before it takes effect).
- **Render:** set Root Directory to `backend`; build `npm ci && npm run build`
  (`postinstall` generates Prisma Client); start `npm start`
  (`node dist/src/server.js`); health check `/health`; attach the persistent
  disk and set `UPLOAD_DIR` (see `UPLOAD-STORAGE-RENDER-DISK.md`).
- A `render.yaml` blueprint does not exist; Render can be configured manually
  or via a future blueprint.

## 7. Staging deployment checklist
Repository (requires approval to commit/push)
- [ ] Review and commit the pending Phase 6.14.2/7.1/7.2 changes
- [ ] Include `frontend/vercel.json` and the backend `package.json` fixes
- [ ] Push `main` (no force-push, no history rewrite)

GitHub
- [ ] Create the `staging` environment with protection rules
- [ ] Add environment-scoped secrets (names in section 5)
- [ ] Optionally protect `main` and require CI to pass

Database (requires approval; no migration executed here)
- [ ] Create a dedicated staging PostgreSQL database or Neon branch
- [ ] Store its connection strings only in Render/staging secrets
- [ ] Run `npx prisma migrate deploy` against staging when approved

Render (staging service)
- [ ] Create the web service from this repository, root `backend`
- [ ] Build `npm ci && npm run build`, start `npm start`, health `/health`
- [ ] Attach the persistent disk and set `UPLOAD_DIR`
- [ ] Set all environment variables from section 5
- [ ] Set `MAIL_MODE=smtp` with working SMTP settings
- [ ] Set `CORS_ORIGIN` and `FRONTEND_URL` to the staging frontend origin

Vercel (staging project)
- [ ] Import the repository with root `frontend`
- [ ] Set `VITE_API_BASE_URL` to the staging API origin
- [ ] Confirm the SPA rewrite from `frontend/vercel.json`

Post-deploy verification
- [ ] `GET /health` returns 200
- [ ] Login works for a staging-only account
- [ ] Deep-link refresh works (for example `/workspace/users`)
- [ ] Upload an avatar and an attachment, redeploy, confirm they persist
- [ ] Password-reset email is delivered through SMTP
- [ ] Confirm no development data or accounts are present in staging

## 8. Blockers and recommended next steps
**Blockers**
1. The staging-relevant work is **uncommitted** - GitHub-triggered deployments
   would use the last pushed commit. Commit/push requires your approval.
2. No staging infrastructure exists yet (Render service, Vercel project,
   staging database, disk). **NOT EXECUTED.**
3. `prisma migrate deploy` and catalog seeding for staging require your
   approval. **NOT EXECUTED.**
4. GitHub environment/branch-protection settings cannot be inspected or
   changed from this machine without GitHub access. **NOT EXECUTED.**

**Recommended next steps (in order)**
1. Approve committing and pushing the pending changes.
2. Add `TEST_DATABASE_URL` (and optionally a PostgreSQL service) to CI to stop
   skipping integration tests.
3. Add a staging deploy workflow (or connect Vercel/Render Git integrations)
   targeting the `staging` GitHub environment.
4. Provision the staging database, Render service and Vercel project.
5. Run the staging checklist with migrations only after explicit approval.

No deployment was performed, and no GitHub or external service was modified.
