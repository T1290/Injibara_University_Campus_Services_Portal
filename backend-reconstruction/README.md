# Backend Reconstruction Workspace

**Status: reserved - contains no implementation.**

This folder is the agreed home for replacement code when a backend component is
**proven defective** and approved for reconstruction. The existing `backend/`
remains the running implementation and must not be duplicated here.

## Rules
- Reconstruct one component at a time, with evidence of the defect.
- Preserve the existing API contracts (prefix `/api/v1`) unless an approved
  architectural defect requires a change.
- No competing implementations: a component lives in either `backend/` or here,
  never both.
- No database writes, migrations or destructive tests without explicit
  authorization.
- Never point tests at the `inu_campserve` development database.

## Current evidence (why this folder is empty)
The forensic assessment found **no backend module proven defective**:
- Prisma schema and database structure are compatible (30 models, no missing
  tables or mapped columns; migrations up to date).
- The only confirmed defect is the **database credential configuration**: the
  password stored in `backend/.env`, `backend/backend.env` and `pgpass.conf`
  is identical but rejected by PostgreSQL, while pgAdmin connects with a
  different, current credential. This is a configuration divergence, not a
  code defect - resolving it needs the current password from the administrator.

Until connectivity is restored and the regression suite can run, reconstruction
is not justified. See `docs/database/DATABASE-INCIDENT-REPORT.md` and the
diagnostic reports in the conversation.
