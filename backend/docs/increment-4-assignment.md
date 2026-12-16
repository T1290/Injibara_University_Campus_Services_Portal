# Increment 4 - Assignment Management and Technician Workflow

## Status

Implemented: assignment creation, reassignment, technician accept/decline, assignment
listing/detail/history, request-centric assignment endpoints, the dedicated `CANCELLED`
request status, concurrency protection and unit tests. Database integration tests remain
blocked (no PostgreSQL credentials / `TEST_DATABASE_URL`).

## API endpoints

All routes require authentication. `PATCH` is the frontend contract; `POST` aliases are
also provided for accept/decline.

### Assignment-centric (`/api/v1/assignments`)

| Method | Path | Access |
|---|---|---|
| POST | `/` | `request:assign` (body includes `requestId`) |
| GET | `/` | Assignment read scope |
| GET | `/my` | Technician (`request:read:assigned`) |
| GET | `/:assignmentId` | Assignment visibility policy |
| GET | `/:assignmentId/history` | Assignment visibility policy |
| POST | `/:assignmentId/reassign` | `request:assign` |
| PATCH/POST | `/:assignmentId/accept` | `assignment:respond`, assigned technician |
| PATCH/POST | `/:assignmentId/decline` | `assignment:respond`, assigned technician, reason required |

### Request-centric (`/api/v1/requests`)

| Method | Path | Access |
|---|---|---|
| POST | `/:requestId/assignments` | `request:assign` |
| POST | `/:requestId/assignments/reassign` | `request:assign` |
| GET | `/:requestId/assignments` | Request visibility policy |

Response shapes match the unified frontend: `data.assignment`, `data.assignments`
(including `GET /assignments/my`), and the standard `{ success, data }` envelope.

## Assignment lifecycle

1. **Assign** - allowed for request statuses `SUBMITTED`, `UNDER_REVIEW` or `REOPENED`
   with no active assignment. The request moves to `ASSIGNED`, `currentAssigneeId` and
   `currentTeamId` are set, a status-history row is written, and a notification is created
   for the technician.
2. **Accept** - only the assigned technician, only while the assignment is `ACTIVE`,
   unaccepted, and the request is `ASSIGNED`. The assignment records `acceptedAt`; the
   request moves to `IN_PROGRESS`; history, audit and a coordinator notification are written.
3. **Decline** - same ownership/state checks plus a reason. The assignment becomes
   `CANCELLED` with `unassignedAt` and the reason; the request returns to `UNDER_REVIEW`
   with assignee/team cleared. It is never marked resolved.
4. **Reassign** - only for a request in `ASSIGNED` status with an active assignment. The old
   assignment becomes `REASSIGNED` (never overwritten), a new `ACTIVE` assignment is created,
   and the request's current technician/team are updated. No status change occurs, so the
   assignment rows and audit log carry the history.

## Roles

| Role | Assignment behaviour |
|---|---|
| STUDENT / INSTRUCTOR / ADMIN_STAFF | Read assignments on their own requests |
| COORDINATOR | Assign, reassign, read all, list/filter |
| TECHNICIAN | Read only own assignments; accept/decline own assignments |
| SUPERVISOR | Oversight read of assignments |
| MANAGEMENT | No assignment access |
| SYSTEM_ADMIN | Administrative read only; cannot assign/reassign/accept/decline |

Multi-role accounts use the union of their assigned roles' permissions.

## CANCELLED status migration

- `RequestStatus` gained `CANCELLED`; `AuditAction` gained `REQUEST_CANCELLED`.
- New additive migration: `prisma/migrations/20261216000000_cancelled_request_status/migration.sql`
  containing only `ALTER TYPE ... ADD VALUE` statements.
- The initial and membership migrations are unchanged.
- The migration is **not applied**. No seed or reset was run.
- Reasons are stored in `StatusHistory.reason` and the audit log; no cancellation-reason
  column was added.

## Security and concurrency

- Authentication on every route; permission checks via `authorizePermission`.
- Technician isolation, requester ownership and oversight/admin visibility are enforced in
  the service, not the client.
- Only the assigned technician can accept/decline; only coordinators can assign/reassign.
- All assignment mutations lock the request row (`SELECT ... FOR UPDATE`) and use
  conditional `updateMany` guards to prevent concurrent double assignment/acceptance.
- Transactions cover assignment rows, request updates, history, audit and notifications.
- Strict Zod whitelists prevent mass assignment; UUID parameters are validated.
- Assignment history hides other technicians' records from technician-only access.

## Notification integration points (Increment 6)

Already created inside assignment transactions using the Increment 1 helper:

| Event | Template | Recipient |
|---|---|---|
| Assignment created | `buildRequestAssignedNotification` | Assignee technician |
| Assignment accepted | `buildAssignmentResponseNotification` (`accepted: true`) | Assigning coordinator |
| Assignment declined | `buildAssignmentResponseNotification` (`accepted: false`) | Assigning coordinator |
| Assignment reassigned | `buildRequestReassignedNotification` | New technician |

The Notifications **API** is not implemented yet. `NotificationType` has no dedicated
accepted/declined values; the event is carried in the payload (`ASSIGNMENT_ACCEPTED` /
`ASSIGNMENT_DECLINED`). A future additive enum migration may split these.

## Frontend compatibility findings

- Matching paths: `POST /requests/:id/assignments`, `POST /requests/:id/assignments/reassign`,
  `GET /requests/:id/assignments`, `GET /assignments/my`,
  `PATCH /assignments/:id/accept`, `PATCH /assignments/:id/decline`.
- Matching payloads: `serviceTeamId`, `assignedToUserId`, `assignmentNote`, `reason`.
- Matching response shapes: `data.assignment`, `data.assignments`.
- Reassignment is restricted to `ASSIGNED` requests, while the current coordinator UI also
  lists `IN_PROGRESS`/`ESCALATED` requests as reassignable. This is a documented restriction
  (consistent with the lifecycle); the frontend would receive `409 REQUEST_NOT_REASSIGNABLE`.
- The frontend's status label map does not yet include `CANCELLED`; the raw value would be
  displayed until the frontend is updated (not modified in this increment).

## Files

**New**
- `src/repositories/assignment.repository.ts`
- `src/services/assignment.service.ts`
- `src/controllers/assignment.controller.ts`
- `src/routes/assignment.routes.ts`
- `prisma/migrations/20261216000000_cancelled_request_status/migration.sql`
- `tests/unit/assignment.service.test.ts`
- `tests/unit/assignment.access.test.ts`
- `tests/unit/assignment.validator.test.ts`
- `tests/unit/assignment.routes.test.ts`

**Modified**
- `prisma/schema.prisma` (`CANCELLED`, `REQUEST_CANCELLED`)
- `src/constants/permissions.ts` (`request:cancel`)
- `src/domain/requestStatus.ts` (cancellation transitions, `SUBMITTED -> ASSIGNED`)
- `src/services/request.service.ts` (cancellation now uses `CANCELLED`)
- `src/repositories/request.repository.ts` (`lockById`)
- `src/validators/assignment.validator.ts`
- `src/routes/request.routes.ts`, `src/routes/index.ts`
- Existing tests updated for the new status/permission.

## Test status

Executed without a database:

- `npm run typecheck` - passed
- `npm run typecheck:test` - passed
- `npm run build` - passed
- `npm test` - **223 passed, 30 skipped** (18 test files: 17 passed, 1 skipped)
- Backend lint - unavailable (no ESLint configuration)

Not executed: database integration tests (skipped without `TEST_DATABASE_URL`).
