# Phase 7.0 - Deployment Readiness Audit

Read-only audit of the INU CampServe repository. No database migration, mutation
or configuration change was executed. Secret values are never reproduced here.

Target topology: Frontend on **Vercel**, backend on **Render**, database on a
**managed PostgreSQL** provider (Neon candidate).

## Verdict

| Component | Verdict | Summary |
|---|---|---|
| Frontend (Vercel) | **Ready with required configuration** | Builds cleanly, but SPA rewrites, the API origin and a missing `.env.example` must be handled. |
| Backend (Render) | **Not ready as-is** | The declared `start` script cannot find the built entry point; Prisma generation and upload persistence must be configured. |
| Database (Neon) | **Ready with connection/schema changes** | 15 Prisma migrations exist; a pooled runtime URL plus a direct migration URL should be configured. |

---

## 1. Frontend audit

### What exists
- `package.json` scripts: `dev` (Vite), `build` (`vite build`), `lint`,
  `preview`, `test` (`node --test tests`).
- `vite.config.js`: React + Tailwind plugins, `@` -> `src` alias, dev port 5173
  with `strictPort`. No `base`, no proxy, no custom `build.outDir`.
- Routing: `BrowserRouter` in `main.jsx` with many client-side routes in `App.jsx`.
- API origin: `VITE_API_BASE_URL` in `src/services/api.js`, falling back to
  `http://localhost:4000`, then `/api/v1`.
- No `vercel.json`, no `_redirects`, no `frontend/.env.example` (the frontend
  README references one), and no `engines` field.

### Findings

| Severity | Finding | Recommendation |
|---|---|---|
| **Blocker for deep links** | Client-side routing without an SPA fallback. On Vercel, refreshing `/workspace/users` or opening a reset link returns 404 because no rewrite to `index.html` is configured. | Add `vercel.json` with a rewrite of all paths to `/index.html` (excluding real files), or configure equivalent rewrites in the Vercel project. |
| **High** | `VITE_API_BASE_URL` is not set anywhere. A missing value silently targets `http://localhost:4000` in production. Vite inlines it at build time. | Set it in the Vercel production/preview environments to the Render API origin; rebuild after any change. |
| Medium | No `frontend/.env.example`, although the README instructs copying one. | Add it with the single `VITE_API_BASE_URL` placeholder. |
| Medium | The production bundle is a single ~936 kB JS chunk (Vite warning). | Consider route-level `React.lazy`/manual chunks for first-load performance. |
| Low | `frontend/package.json` has no `engines` field; tests use the Node test runner. | Pin Node 20/22 (`.mise.toml` already pins 22). |
| Info | Assets and fonts come from Google Fonts at runtime. | Acceptable; note the external dependency in the CSP if one is added later. |

### Exact Vercel requirements
- Install: `npm ci`
- Build: `npm run build`
- Output directory: `dist`
- Node: 20 or 22
- Environment: `VITE_API_BASE_URL=https://<backend-host>` (no trailing `/api/v1`)
- Rewrite: SPA fallback to `/index.html`

---

## 2. Backend audit

### What exists
- `package.json` scripts: `dev` (tsx watch), `build` (`tsc`), `start`
  (`node dist/server.js`), `typecheck`, `test`, and Prisma scripts.
- `tsconfig.json`: strict, CommonJS, ES2022, `rootDir: "."`, includes `src/**`
  and `prisma/**`, output `dist`.
- Express app (`src/app.ts`): `helmet()`, CORS from one configured origin with
  credentials, `morgan`, JSON/urlencoded bodies limited to 1 MB, `/health`,
  routes under `API_PREFIX` (default `/api/v1`), 404 handler, central error handler.
- `src/server.ts`: verifies `prisma.$connect()` at boot, listens on `PORT`,
  handles SIGINT/SIGTERM with graceful shutdown.
- `trust proxy` is set to 1 (correct behind Render's proxy).
- Authentication: JWT bearer tokens (issuer/audience checked, 1-day default
  expiry), token-version revocation, account-status check, forced password-change
  gate. Authorization uses role and permission middleware on every router
  (auth, admin, catalog, requests, assignments, reports, resolutions, etc.).
- Rate limiting is applied to login, forgot-password and reset-password.
- Uploads: Multer disk storage in `UPLOAD_DIR`, MIME allowlist, size limit,
  server-generated filenames, path-traversal guard, authenticated download routes.

### Findings

| Severity | Finding | Recommendation |
|---|---|---|
| **Blocker** | `npm start` fails. `tsc` emits `dist/src/server.js` (verified), but the script runs `node dist/server.js`, producing `MODULE_NOT_FOUND` (verified by execution). | Change `start` to `node dist/src/server.js` (or split a `src`-only build tsconfig and adjust `rootDir`). |
| **High** | No `postinstall`/build step runs `prisma generate`. | Render build command: `npm ci && npx prisma generate && npm run build`. |
| **High** | Attachments and avatars are written to local disk (`UPLOAD_DIR`, default `uploads`). Render's filesystem is ephemeral; files disappear on every deploy/restart, and a second instance would not share them. | Attach a persistent Render disk mounted at `UPLOAD_DIR`, or move to object storage (S3-compatible/Cloudinary). Keep one instance if using a disk. |
| Medium | Rate limiting is an in-process `Map`. Counters reset on restart and are not shared across instances. | Acceptable for a single Render instance; use a shared store (Redis) if scaling out. |
| Medium | No production guard on `MAIL_MODE`. If left at `console`, password-reset links are printed to server logs instead of being emailed. | Require `MAIL_MODE=smtp` (and SMTP settings) in production, or add a startup check that rejects `console`/`ethereal` when `NODE_ENV=production`. |
| Low | `bcrypt` is a native dependency. | Render must have prebuilt binaries or build tools; verify on first deploy. |
| Low | No compression middleware. | Optional: add `compression` for JSON/CSV responses. |
| Info | Health endpoint is `GET /health` at the root (not under `/api/v1`). | Use `/health` as the Render health-check path. |
| Info | Graceful shutdown, `x-powered-by` disabled, production error messages sanitized. | Good as-is. |

### Can the backend run on Render?
**Yes, after configuration.** It is a standard long-running Express process that
reads `PORT` from the environment, binds all interfaces by default, exposes a
health endpoint and shuts down gracefully. Required Render configuration:
- Build: `npm ci && npx prisma generate && npm run build`
- Start: `node dist/src/server.js` (or fix `package.json` first)
- Health check: `/health`
- Release/pre-deploy: `npx prisma migrate deploy`
- Environment variables: see section 4
- Persistent disk for `UPLOAD_DIR` (or object storage)
- Node 20/22

---

## 3. Database audit

### Schema
- `provider = "postgresql"`, `url = env("DATABASE_URL")` only.
- No `directUrl` and no `shadowDatabaseUrl` are configured.
- Prisma client generator uses the default output (`node_modules/@prisma/client`).

### Migration history
- 15 SQL migrations committed under `backend/prisma/migrations`, dated
  2026-12-13 through 2026-12-19, plus `migration_lock.toml`.

### Client generation
- Only the manual `prisma:generate` script exists. There is no `postinstall`
  hook, so a plain `npm install` on Render may rely on `@prisma/client`'s
  implicit postinstall; an explicit `npx prisma generate` in the build is safer.

### Production migration strategy
- Use `npx prisma migrate deploy` (never `migrate dev`) as a Render release or
  pre-deploy command.
- `prisma migrate deploy` should run before the new instance serves traffic.
- Do not run `prisma db push` against production.
- `npm run prisma:seed` is **not** read-only in production: even with
  `SEED_MANIFEST_ACCOUNTS` unset, it upserts roles, categories, teams and
  services. Only run it deliberately, and know that manifest account
  synchronization is skipped when `NODE_ENV=production`.

### Connection pooling (Neon)
- Put the **pooled** Neon connection string in `DATABASE_URL` for the Render
  runtime.
- Add `directUrl = env("DIRECT_URL")` to the datasource and set `DIRECT_URL` to
  the unpooled endpoint so migrations bypass the pooler. This requires a schema
  change plus `prisma generate`.
- Tune `connection_limit` (and `pool_timeout`) in the URL for the Render
  instance size; a long-running Render service does not need the serverless
  `connection_limit=1` setting.
- Use TLS (`sslmode=require`) in the connection string.
- Backups, point-in-time recovery and retention are provider responsibilities;
  nothing in the repository configures them.
- The project baseline states PostgreSQL 19; confirm the managed provider
  offers a compatible major version before cutover. The migrations are plain SQL
  and are not tied to a specific minor version.

---

## 4. Environment configuration

Names and purposes only - no values are reproduced.

### Frontend (Vercel)
| Variable | Purpose | Environments |
|---|---|---|
| `VITE_API_BASE_URL` | Backend origin; `/api/v1` is appended by the client | Development, preview, production |
| `E2E_BASE_URL` | Playwright base URL override | Testing only |

### Backend - core
| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development` / `test` / `production` behavior (logging, error text, seed guard) |
| `PORT` | HTTP listen port (Render provides it) |
| `API_PREFIX` | API route prefix (default `/api/v1`) |
| `DATABASE_URL` | PostgreSQL connection string (pooled endpoint in production) |
| `DIRECT_URL` | Recommended, not yet supported by the schema: direct endpoint for migrations |

### Backend - authentication and sessions
| Variable | Purpose |
|---|---|
| `JWT_ACCESS_SECRET` | HMAC secret for access tokens (required; no strength validation) |
| `JWT_ACCESS_EXPIRES_IN` | Access-token lifetime (default `1d`) |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost (default 12) |

### Backend - password recovery and mail
| Variable | Purpose |
|---|---|
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | Reset-link lifetime |
| `PASSWORD_RESET_CODE_TTL_MINUTES` | Legacy admin-issued code lifetime |
| `PASSWORD_RESET_CODE_LENGTH` | Legacy code length |
| `TEMPORARY_PASSWORD_TTL_HOURS` | First-login temporary credential lifetime |
| `FRONTEND_URL` | Absolute frontend origin used to build reset links |
| `MAIL_MODE` | `console`, `ethereal` or `smtp` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | SMTP delivery settings |

### Backend - CORS, uploads, limits, seed
| Variable | Purpose |
|---|---|
| `CORS_ORIGIN` | Exact allowed frontend origin |
| `UPLOAD_DIR` | Upload storage directory |
| `MAX_UPLOAD_SIZE_BYTES` | Per-file size limit |
| `ALLOWED_UPLOAD_MIME_TYPES` | Comma-separated MIME allowlist |
| `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX` | Auth endpoint rate-limit window and maximum |
| `SEED_MANIFEST_ACCOUNTS` | Allows manifest synchronization during seeding in production |

### Testing / E2E only
| Variable | Purpose |
|---|---|
| `TEST_DATABASE_URL` | Dedicated test database (name must contain `test`; E2E expects `inu_campserve_test_ci`) |
| `E2E_ACCOUNTS` | JSON account list for Playwright (or the gitignored `e2e-accounts.local.json`) |
| `E2E_PROVISION_PASSWORD` | Password used when provisioning E2E accounts |

---

## 5. Security audit

| Area | Finding | Severity | Recommendation |
|---|---|---|---|
| HTTPS | TLS is terminated by Vercel/Render; Helmet sets HSTS. No app-level HTTP->HTTPS redirect. | Info | Keep TLS at the platform; ensure custom domains are HTTPS-only. |
| CORS | Single configured origin, credentials enabled, no wildcard. Default is `localhost:5173`. | Medium | Set `CORS_ORIGIN` to the exact Vercel production origin (and preview origin if needed). |
| Authentication | Bearer JWT, issuer/audience validated, token-version revocation, forced password change, bcrypt hashes. | Good | - |
| Token storage | Access token in `sessionStorage`; no refresh token or rotation. | Medium | XSS would expose the token; tighten CSP and consider short-lived tokens plus refresh rotation. |
| JWT secret | Required but only checked for non-emptiness. | Medium | Enforce a minimum length/entropy and generate a unique production secret. |
| Cookies / CSRF | No cookies are used. | Info | CSRF is not applicable; do not switch to cookie auth without adding CSRF protection. |
| Rate limiting | In-memory, auth endpoints only, no global limiter. | Medium | Fine for a single instance; add a shared store and a global limiter if exposed publicly at scale. |
| File uploads | MIME allowlist (client-declared), size limit, random stored names, path-traversal guard, authenticated downloads. | Medium | Consider magic-byte validation; storage durability is covered in section 2. |
| Logs | No bodies, passwords or tokens logged; Prisma diagnostics are sanitized. Reset links can be printed when `MAIL_MODE=console`. | Medium | Enforce SMTP in production and keep logs access-controlled. |
| Exposed credentials | `.env` files are gitignored, but `backend/.env.example` contains a concrete local database credential and a JWT placeholder. | Medium | Replace with obvious placeholders; never reuse development credentials in production. |
| Uploads directory | `uploads/` is not in `.gitignore`. | Low | Ignore it to prevent accidental commits of user files. |
| Repo hygiene | The root `README.md` contains unresolved merge-conflict markers. | Low | Resolve before a public release. |
| Headers | Helmet defaults, `x-powered-by` disabled, production error messages sanitized. | Good | - |

---

## 6. Deployment checklist

Frontend (Vercel)
- [ ] Add SPA rewrite to `/index.html`
- [ ] Set `VITE_API_BASE_URL` for production and preview
- [ ] Add `frontend/.env.example`
- [ ] Build with Node 20/22, output `dist`

Backend (Render)
- [ ] Fix `start` to `node dist/src/server.js` (verified failure today)
- [ ] Build with `npx prisma generate`
- [ ] Pre-deploy `npx prisma migrate deploy`
- [ ] Set all required environment variables
- [ ] Set `MAIL_MODE=smtp` with working SMTP credentials
- [ ] Mount a persistent disk for `UPLOAD_DIR` or adopt object storage
- [ ] Health check `/health`
- [ ] Set `CORS_ORIGIN` and `FRONTEND_URL` to the Vercel origin

Database (Neon)
- [ ] Create the database and store credentials in the Render dashboard only
- [ ] Use the pooled URL for `DATABASE_URL`
- [ ] Add `DIRECT_URL` for migrations
- [ ] Confirm the PostgreSQL major version
- [ ] Enable backups / point-in-time recovery
- [ ] Initial administrator account created by an explicit, audited process

## 7. Open decisions
1. Upload persistence: Render disk (simple, single instance) vs object storage
   (durable, horizontally scalable).
2. Mail delivery: which SMTP provider, and whether to hard-fail at startup when
   `MAIL_MODE` is not `smtp` in production.
3. Whether to add `DIRECT_URL` to the Prisma schema (recommended for Neon).
4. Whether to keep the current single access token or add refresh-token rotation.
