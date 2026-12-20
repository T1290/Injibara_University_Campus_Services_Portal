# Upload Storage on Render - Persistent Disk Runbook

Decision (approved): keep local disk storage and mount a Render persistent disk.
No application code change is required - `UPLOAD_DIR` is already read from the
environment and the backend creates the directory on startup.

Scope: request attachments, work-update and clarification attachments, and
profile avatars. Files are served only through authenticated endpoints, never
statically.

## 1. Repository-side state
- `UPLOAD_DIR` defaults to `uploads` (relative to the backend working directory).
- `backend/.env.example` documents the Render value.
- `backend/.gitignore` excludes `uploads/*` while keeping `.gitkeep`.

## 2. Render configuration (requires Render dashboard access)
These steps cannot be executed from the repository and are **NOT EXECUTED**:

1. Open the backend web service in Render.
2. Add a persistent disk:
   - Name: `campserve-uploads`
   - Mount path: `/var/data`
   - Size: start at 1 GB (grow later; disks can be resized).
3. Add the environment variable `UPLOAD_DIR=/var/data/uploads`.
4. Redeploy the service.
5. Keep exactly **one** instance while using a disk - it is not shared between
   instances.

At startup the backend runs `mkdirSync(UPLOAD_DIR, { recursive: true })`, so
`/var/data/uploads` is created automatically if the disk is mounted.

## 3. Migrating existing files
Existing files are in `backend/uploads` on the development machine. They are
referenced by name from PostgreSQL (`Attachment.storedName`,
`User.avatarStoredName`), so file names must be preserved exactly.

1. Back up `backend/uploads` first (archive it somewhere safe). Do not delete it.
2. Choose a quiet period; stop creating new uploads.
3. Transfer the files to the mounted disk using whatever Render access your plan
   provides (dashboard shell, SSH/scp if enabled, or a one-off authenticated
   script). Target directory: `/var/data/uploads`.
4. Preserve file names and approximate permissions so the service user can read
   them.
5. Spot-check: an existing attachment downloads and an existing avatar renders.

A simple transfer pattern, where the Render shell is available:

```bash
# on the Render shell
mkdir -p /var/data/uploads
# receive the archive, then:
tar -xzf uploads.tar.gz -C /var/data/uploads
```

## 4. Verification after redeploy
- `GET /health` returns 200.
- Upload a new avatar and a new request attachment, then trigger a redeploy and
  confirm both still download/render.
- Confirm an existing attachment still downloads.
- Confirm `UPLOAD_DIR` is the mounted path (the disk should contain new files).

## 5. Operational notes
- The disk survives deploys and restarts but belongs to this one service.
- Snapshots/backups are your responsibility: periodically copy
  `/var/data/uploads` off the disk. Database metadata without files means broken
  downloads.
- Rollback: keep a full archive of the files. Setting `UPLOAD_DIR` back to
  `uploads` would point at the ephemeral filesystem, so only do that together
  with a restore of the files.
- Never commit uploads or disk contents to Git.
