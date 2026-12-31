# Database Incident Report

Project: INU CampServe · Date: 19 December 2026
Status: **Assessment only** - no restoration, recreation or destructive operation has been performed.

## 1. Incident summary
During Phase 8.1, a credential-rotation helper rewrote `TEST_DATABASE_URL` using the development URL as its base (the test URL was not present in that process). Backend integration tests therefore connected to the development database and executed their destructive setup against it.

## 2. Timeline of known events
1. Group manually deleted audit history (intentional).
2. Group intended to remove eight demo accounts `INU-DEMO-001…008` (intentional).
3. Group manually deleted other personally created test accounts (intentional; no complete list).
4. PostgreSQL `postgres` role password rotated; `.env`, `.env.test` and `backend.env` updated (SEC-01).
5. A backend regression run used the misconfigured `TEST_DATABASE_URL`, reaching the development database.
6. The misconfiguration was detected during the run; further test execution was stopped.
7. `.env.test` was corrected to target `inu_campserve_test_ci` and the connection verified.
8. Read-only inspection and a current-state backup were performed.

## 3. Intentional audit-log deletion
Historical audit rows were deleted by the group. They are **not** restored or recreated. Audit logging functionality itself remains in the application.

## 4. Intentional demo-user deletion
The eight `INU-DEMO-*` accounts were to be removed. They are **not** recreated automatically.

## 5. Additional personally created user deletions
Further accounts created during development were deleted by the group. Their identities are not fully recorded and are **not** invented or recreated here.

## 6. Current remaining population (verified)
32 accounts, all ACTIVE, all `@inu.edu.et`, all with official University IDs:

| Role | Count |
|---|---|
| SYSTEM_ADMIN | 1 (TUT MACHAR, `INU1700985`, `example@inu.edu.et`) |
| STUDENT | 10 |
| ADMIN_STAFF | 5 |
| TECHNICIAN | 5 |
| COORDINATOR | 3 |
| SUPERVISOR | 3 |
| INSTRUCTOR | 3 |
| MANAGEMENT | 2 |
| **Total** | **32** |

This matches the expected distribution. No account was modified during this assessment.

## 7. PostgreSQL credential rotation
- Role: `postgres`. New credential verified; the old credential is rejected.
- Configuration updated in `.env`, `.env.test` and `backend.env` (values never printed).
- **Git history still contains the old credential**; no history rewrite was performed.
- Other local projects using the same PostgreSQL role will require the new credential.

## 8. Accidental test-database misconfiguration
- Root cause: rotation helper used the development URL as the base when rewriting `.env.test`.
- Containment: `.env.test` corrected to `inu_campserve_test_ci`; connection verified; no tests executed since.
- Dev target `inu_campserve` and test target `inu_campserve_test_ci` are now different databases.

## 9. Confirmed affected tables
The integration setup truncates: audit logs, password reset tables, notifications, feedback, attachments, status history, work updates, assignments, service requests, service notices, campus locations, service teams, services, service categories, user roles, users and roles. Exact per-table counts after the event could not be fully captured before the protected population was verified; the following is confirmed:
- Service requests were present after the event (a test-created record, count 1 at the post-incident check) while the pre-incident list had been cleared to 0 by instruction.
- Archived legacy accounts (16) are no longer present.
- The 32 manifest accounts are present and correct.

## 10. Available recovery mechanisms
| Mechanism | Availability |
|---|---|
| Pre-incident SQL/custom dump | **None found** |
| Automated PostgreSQL backups | **None configured** |
| WAL archive / PITR | **Not configured** (no evidence) |
| Filesystem/storage snapshots | **Not found** |
| Other project environments/snapshots | Test database only (`inu_campserve_test_ci`) |
| **Current-state backup** | **Created**: `C:\Users\tutma\Desktop\INU CampServe\backups\inu_campserve-current-state-20261219-140308.dump` (custom format, 112 KB) |

## 11. Backup limitations
No pre-incident backup exists. Historical data removed before this assessment therefore cannot be restored from a local backup. No recovery is claimed.

## 12. Current database integrity
- PostgreSQL reachable; Prisma migration status: **schema up to date**.
- The 32 protected accounts have unique emails and University IDs and a valid role distribution.
- Development and test databases are separate and correctly targeted.

## 13. Data preservation actions
- No truncate, reset, migration, seed or destructive test was run after the incident.
- All remaining records were left untouched.
- A current-state dump was created outside the repository.

## 14. Remaining risks
- No pre-incident recovery point.
- Old database credential remains in Git history.
- Integration tests remain suspended until isolation safeguards are approved.

## 15. Recommended next steps (require approval)
1. Approve or reject any recovery attempt (none is likely without a backup).
2. Add an explicit guard so integration setup aborts unless the target database name matches a test pattern and `NODE_ENV=test`.
3. Resume Phase 8.1 regression only after approval.
