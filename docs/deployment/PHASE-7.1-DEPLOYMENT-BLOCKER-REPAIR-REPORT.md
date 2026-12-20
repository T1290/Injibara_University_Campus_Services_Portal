# Phase 7.1 - Controlled Deployment Blocker Repairs

Status: **SAFE FIXES COMPLETE** - the upload storage decision was approved
(Render persistent disk) and is documented. No deployment, commit, push or
database migration was performed.

Reference audit: `docs/deployment/PHASE-7.0-DEPLOYMENT-READINESS-AUDIT.md`.
Every finding below was re-verified against the current working tree before a
change was made.

## Finding-by-finding report

### 1. Backend production start command

- **Original problem:** `package.json` declared `start: node dist/server.js`
  and `main: dist/server.js`, but `tsconfig.json` uses `rootDir: "."` and
  includes `src/**` and `prisma/**`, so TypeScript emits `dist/src/server.js`.
  Running `npm start` failed with `MODULE_NOT_FOUND`.
- **Files changed:** `backend/package.json`.
- **Exact correction:** `start` and `main` now point to `dist/src/server.js`.
- **Verification command:** `npm run build`, then `npm start` in the background
  and `GET http://localhost:4000/health`.
- **Actual result: PASS** - the built server started and `/health` returned
  HTTP 200 with `{"status":"ok",...}`. The process was stopped immediately
  after the check.

### 2. Vercel SPA rewrite

- **Original problem:** The app uses `BrowserRouter` with many client routes,
  but no rewrite/fallback configuration existed, so deep links and refreshes
  would return 404 on Vercel.
- **Files changed:** `frontend/vercel.json` (new).
- **Exact correction:**
  `{"rewrites":[{"source":"/(.*)","destination":"/index.html"}]}`. Vercel
  serves existing static files before applying rewrites, so assets are
  unaffected. No application route was changed.
- **Verification command:** JSON parsed with Node and the rewrite destination
  asserted; `npm run build` (frontend).
- **Actual result: PASS** for configuration validity and build. An actual
  Vercel deployment was **NOT EXECUTED** (no deployment was performed).

### 3. Prisma Client generation in the deployment build

- **Original problem:** Nothing ran `prisma generate` automatically during
  install/build, so a Render build could start TypeScript compilation with a
  missing or stale client.
- **Files changed:** `backend/package.json`.
- **Exact correction:** Added `"postinstall": "prisma generate"`, which runs
  after `npm ci`/`npm install` on the deployment build.
- **Verification command:** `npm run postinstall` (and `npm run prisma:generate`).
- **Actual result: PASS** - Prisma Client v6.19.3 was generated successfully.
- **Note:** if a deployment installs production-only dependencies before
  building, the build command must still run `npx prisma generate` explicitly.

### 4. Real-looking credentials in example environment files

- **Original problem:** `backend/.env.example` contained a concrete local
  database credential instead of a placeholder.
- **Files changed:** `backend/.env.example`.
- **Exact correction:** The password portion of the example `DATABASE_URL` is
  now the placeholder `change-me`. The value is not reproduced here. The
  frontend `.env.example` contains only a local API origin and no secret.
- **Verification command:** Source inspection of both example files.
- **Actual result: PASS**.

### 5. Uploads excluded from Git

- **Original problem (audit):** `uploads/` was reported as not gitignored.
- **Re-verification against current source:** `backend/.gitignore` already
  contains `uploads/*` and `!uploads/.gitkeep` (lines 9-10). `git check-ignore`
  confirms runtime files are ignored, `backend/uploads/.gitkeep` remains
  tracked, and `git status` shows none of the 8 existing upload files.
- **Files changed:** none. A redundant root-level `.gitignore` entry was added
  and then reverted after this verification.
- **Exact correction:** Not required; existing configuration already correct.
- **Verification command:** `git check-ignore -v backend/uploads/<file>` and
  `git ls-files backend/uploads`.
- **Actual result: PASS** - finding was already resolved; no user files were
  deleted or modified.

### 6. README merge-conflict markers

- **Original problem:** `README.md` contained `<<<<<<< HEAD`, `=======`,
  `>>>>>>>` markers plus a stray `git add README.md` line.
- **Files changed:** `README.md`.
- **Exact correction:** Removed the markers and the stray command, kept the
  complete detailed documentation, and preserved the alternate one-line
  project description as a closing subtitle.
- **Verification command:** `grep -E '^(<<<<<<<|=======|>>>>>>>)' README.md`
  and full file read.
- **Actual result: PASS** - no markers remain.

## Verification summary

| Check | Command | Result |
|---|---|---|
| Backend TypeScript build | `npm run build` (backend) | **PASS** |
| Backend start command | `npm start` + `GET /health` | **PASS** (HTTP 200) |
| Prisma Client generation | `npm run prisma:generate` / `npm run postinstall` | **PASS** |
| Frontend production build | `npm run build` (frontend) | **PASS** |
| Frontend ESLint | `npm run lint` (frontend) | **PASS** (0 errors, 0 warnings) |
| Frontend tests | `npm test` (frontend) | **PASS** (121 passed) |
| Configuration validation | `vercel.json` parse + README marker scan + `git check-ignore` | **PASS** |
| Backend tests | `npm test` (backend) | **NOT EXECUTED** in this phase (last run in Phase 6.14.2: 477 passed; no application code changed here) |
| Actual Vercel/Render deployment | - | **NOT EXECUTED** |

## Upload storage decision (documentation only - no change made)

### Current implementation
- Multer disk storage writes into `UPLOAD_DIR` (default `uploads`, resolved
  from `process.cwd()`).
- Two upload paths: request/work/clarification attachments (up to 5 files,
  MIME allowlist, size limit) and a single profile avatar (JPEG/PNG/WebP).
- File names are server-generated UUIDs with a safe extension; original names
  are stored only in the database.
- Metadata lives in PostgreSQL: `Attachment.storedName`/`originalName`/
  `mimeType`/`size`/`ownerType`, and `User.avatarStoredName` with
  `avatarUpdatedAt`.
- Files are never served statically: downloads go through authenticated
  controllers (`res.download` for attachments, `res.sendFile` for avatars)
  with a path-traversal guard.

### What is stored
Avatars, request-submission attachments, work-update attachments and
clarification-response attachments - all in the same directory.

### Option A - Render persistent disk
- Attach a disk, mount it (for example `/var/data`), set
  `UPLOAD_DIR=/var/data/uploads`.
- No application code change; existing files can be copied once.
- Disk is tied to one service instance: no horizontal scaling, no sharing with
  other services, and backups/snapshots must be managed manually.

### Option B - Cloud object storage
- S3-compatible storage (AWS S3, Cloudflare R2, Backblaze B2) or an image
  service such as Cloudinary.
- Requires a storage adapter, changes to upload/download/delete code, and
  either signed URLs or continued proxying through the API. The database can
  keep the same stored name as the object key.
- Durable across deploys, shareable across instances, with provider-managed
  redundancy and lifecycle policies.

### Migration risks
- Every existing file must be copied before cutover, preserving stored names;
  otherwise database references break.
- Delete/replace paths (`removeUploadedFiles`, previous-avatar removal) must
  target the new store or the old one during a dual-read window.
- Avatar versioning (`avatarUpdatedAt`) and cache behavior must stay correct.
- Partial migrations need a rollback plan and a verified backup; no database
  migration is required if object keys keep the current stored names.
- Authorization and path-traversal protections must be preserved.

### Decision (approved)
**Option A - Render persistent disk.** The repository-side part is implemented:
the runbook `docs/deployment/UPLOAD-STORAGE-RENDER-DISK.md` documents the disk
mount, `UPLOAD_DIR` value, file migration, verification and rollback, and
`backend/.env.example` references it. No application code change is required
because `UPLOAD_DIR` is already environment-driven and the backend creates the
directory at startup.

Render dashboard steps (attach the disk, set `UPLOAD_DIR=/var/data/uploads`,
redeploy, copy existing files) are **NOT EXECUTED** - they require Render
access. Option B remains the path if multi-instance scaling or managed
durability becomes a requirement.
