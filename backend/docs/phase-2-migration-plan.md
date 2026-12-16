# Phase 2 Migration Plan (INU CampServe)

## Scope
This plan covers **database schema/migration planning only** for Phase 2.
No API routes/controllers/services are implemented in this phase.

## Inputs (source of truth)
- SRS: `04_INU_CampServe_SRS/INU_CampServe_Group_6_SRS.docx` (primary)
- Stakeholder requirements: `01_Requirments gathering/CSRMS_Stakeholder_Requirements.docx`
- Approved Phase 2 decisions:
  - Stack: Node.js + Express + TypeScript + Prisma + PostgreSQL
  - Admin-assisted password reset (hashed single-use code, 15-min expiry, audit logged)
  - Backend location: `Injibara_University_Campus_Services_Portal/backend/`

## Schema design decisions

### Core SRS entities (15) included
`User`, `Role`, `UserRole`, `ServiceCategory`, `ServiceTeam`, `CampusLocation`,
`ServiceRequest`, `Assignment`, `WorkUpdate`, `StatusHistory`, `Attachment`,
`Notification`, `ServiceNotice`, `Feedback`, `AuditLog`.

### Implementation-support entity (justified)
`PasswordResetCode` (added):
- Required to satisfy approved admin-assisted reset flow without email/SMS.
- Stores only `codeHash` (never plain code), expiry, used/invalidated timestamps, issuer/admin actor.
- Reset issuance/use/invalidation also recorded in `AuditLog`.

### Key integrity rules
- Stable UUID PKs for all tables.
- `ServiceRequest.referenceNumber` is unique and never reused (BR-01).
- RBAC via `UserRole` many-to-many (supports approved multi-role cases).
- `StatusHistory` and `Assignment` are append-oriented records (no silent overwrite).
- `Feedback` unique per (`requestId`, `requesterId`) as a safe default policy.
- Timestamps on operational records (`createdAt`/`updatedAt` or event timestamps).
- FKs with restrictive deletes for business records; cascades only where safe (e.g., request-owned children).

### Enums aligned to SRS
- `RequestStatus`: SUBMITTED, UNDER_REVIEW, AWAITING_INFORMATION, ASSIGNED, IN_PROGRESS, ESCALATED, RESOLVED, CLOSED, REOPENED, REJECTED.
- `RequestPriority`: LOW, MEDIUM, HIGH.
- Roles seeded as codes for the 8 approved SRS roles.
- Initial 5 categories seeded (Electrical, Water, Dormitory, Internet/Network, Laboratory/Classroom).

### Indexes (initial)
- Request lookup/reporting: `referenceNumber` (unique), `requesterId`, `categoryId`, `status`, `priority`, `submittedAt`, assignee/team.
- Workflow history: `status_history(requestId, changedAt)`, `assignments(requestId)`, `work_updates(requestId, createdAt)`.
- Auth/admin: `users(email, universityId, status)`, `user_roles(userId, roleId)`.
- Notifications/audit: unread/user/time indexes and audit entity/action/time indexes.

## Migration sequence (when DB is configured)

1. **Preflight**
   - Ensure PostgreSQL is running and `.env` has valid `DATABASE_URL`.
   - Confirm DB name: `inu_campserve` (or approved equivalent).

2. **Generate Prisma client**
   ```powershell
   npm run prisma:generate
   ```

3. **Create initial migration (dev)**
   ```powershell
   npm run prisma:migrate:dev -- --name init_campserve_schema
   ```
   Expected result: `prisma/migrations/<timestamp>_init_campserve_schema/migration.sql` created and applied to dev DB.

4. **Seed baseline reference data**
   ```powershell
   npm run prisma:seed
   ```
   Seeds:
   - 8 roles
   - 5 SRS service categories
   - 5 default service teams mapped to categories
   - 1 dev system-admin account (hashed password; change after first login)

5. **Verify schema (DB + Prisma Studio)**
   ```powershell
   npm run prisma:studio
   ```
   Manual checks:
   - all tables/enums created
   - unique constraints (`users.email`, `users.university_id`, `roles.code`, `service_requests.reference_number`, etc.)
   - FKs and indexes present
   - seed rows present

6. **Deploy migration (non-dev / shared env)**
   ```powershell
   npm run prisma:migrate:deploy
   ```

## Transaction-sensitive operations (for API phase)
The following must use Prisma transactions when implemented:
- Request submission + initial `StatusHistory` + notification/audit records.
- Assignment/reassignment + request current-assignee/team/status update + assignment/status history + notification/audit.
- Status transition + request status/timestamps + status history + notification/audit.
- Admin-assisted password reset code issuance/invalidation/use + audit log entries.
- User/role/category administrative changes + audit log entries.

## Risks / follow-ups to confirm before Phase 3
- `referenceNumber` generation strategy (DB sequence + formatted string) will be implemented in service layer; schema enforces uniqueness.
- `Feedback` policy assumed one-per-requester-per-request (can be relaxed if SRS owner decides otherwise).
- `CampusLocation` is normalized but `ServiceRequest.locationText` remains required to preserve requester-provided detail.
- Attachment storage path is local (`uploads/`) for development; production storage location needs ops decision.
- No email/SMS means reset code delivery is manual/admin-mediated; dev-only console print must be disabled in production.

## Phase 2 exit criteria
- [x] Backend scaffold created in `backend/`
- [x] Prisma schema created for SRS entities + justified reset-code table
- [x] Seed script prepared
- [x] Migration commands/sequence documented
- [ ] Migration executed against a configured PostgreSQL instance (requires local DB credentials/runtime)
- [ ] Team review/approval of schema before Phase 3 API implementation
