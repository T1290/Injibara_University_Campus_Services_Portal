# Increment 5 - Service Work and Resolution Management

## Status

Implemented: work updates, progress recording, the clarification workflow, technician
resolution submission, coordinator/supervisor resolution review, controlled closure,
reopening and a combined work-history endpoint. Database integration tests remain blocked
(no PostgreSQL credentials / `TEST_DATABASE_URL`).

## Schema gap and additive migration

The existing schema had `WorkUpdate` but no clarification or resolution records. A new
**additive, unapplied** migration was generated with `prisma migrate diff` (no database
connection):

`prisma/migrations/20261217000000_service_work_models/migration.sql`

It adds:

- `ClarificationStatus` and `ResolutionStatus` enums.
- `clarifications` table (question, status, response, responder, timestamps, request/assignment).
- `resolutions` table (problem, work completed, outcome, notes, review status/reason, timestamps).
- `work_updates.assignment_id` (FK) and `work_updates.time_spent_minutes`.

All changes are additive; no existing table, column or migration is altered or removed.
The migration is **not applied**. The Prisma schema and client were updated and validated,
but runtime against PostgreSQL requires the migration to be applied after approval.

No percentage-based progress column was added; `WorkUpdate.progressStatus` records a
validated progress state (`IN_PROGRESS` or `ESCALATED`) and does not change the request
status arbitrarily.

## API endpoints

All require authentication. Envelope: `{ success: true, data }` / `{ success: false, error }`.

### Request-scoped (`/api/v1/requests`)

| Method | Path | Access |
|---|---|---|
| POST | `/:requestId/work-updates` | `request:work`, accepted assigned technician |
| GET | `/:requestId/work-updates` | Request visibility (internal notes hidden from owners) |
| POST | `/:requestId/clarifications` | `request:clarify`, accepted assigned technician |
| GET | `/:requestId/clarifications` | Request visibility |
| POST | `/:requestId/resolutions` | `request:resolve`, accepted assigned technician |
| GET | `/:requestId/resolutions` | Request visibility |
| POST | `/:requestId/close` | `request:close` + approved resolution |
| POST | `/:requestId/reopen` | `request:reopen` |
| GET | `/:requestId/work-history` | Request visibility |

### Standalone

| Method | Path | Access |
|---|---|---|
| POST | `/api/v1/clarifications/:clarificationId/respond` | Owning requester of the request |
| POST | `/api/v1/resolutions/:resolutionId/approve` | `resolution:review` |
| POST | `/api/v1/resolutions/:resolutionId/reject` | `resolution:review`, reason required |

## Work lifecycle

1. **Work update** - the accepted assigned technician records notes/progress while the
   request is `IN_PROGRESS` or `ESCALATED`. Internal notes are hidden from requester views.
2. **Clarification** - the technician asks a question; the request becomes
   `AWAITING_INFORMATION`. The owning requester answers; the request resumes to
   `IN_PROGRESS` when an accepted assignment exists, otherwise to `UNDER_REVIEW`.
3. **Resolution submission** - the technician submits structured resolution details; the
   request becomes `RESOLVED` (never `CLOSED`). Duplicate pending submissions are rejected.
4. **Resolution review** - a reviewer with `resolution:review` approves it (request stays
   `RESOLVED`) or rejects it with a reason (request returns to `IN_PROGRESS`).
5. **Closure** - `RESOLVED -> CLOSED` only when an approved resolution exists; the active
   assignment is completed and the closure is audited.
6. **Reopening** - `CLOSED`, `RESOLVED` or `REJECTED` -> `REOPENED` with a reason; current
   assignment fields are cleared, the active assignment is released as `REASSIGNED`, and
   historical work/resolution rows are preserved.

## Role matrix

| Role | Work capabilities |
|---|---|
| STUDENT / INSTRUCTOR / ADMIN_STAFF | View own request work history; respond to clarifications on own requests |
| COORDINATOR | Oversight; review/approve/reject resolutions; close and reopen |
| TECHNICIAN | Work updates, clarification requests, resolution submission on accepted assignments |
| SUPERVISOR | Oversight; resolution review; close and reopen |
| MANAGEMENT | No operational work access |
| SYSTEM_ADMIN | Administrative access only; no work, review, close or reopen |

Multi-role accounts use the existing permission union. `SYSTEM_ADMIN` does not inherit
operational permissions.

## Permissions added

- `resolution:review` (COORDINATOR, SUPERVISOR)
- `request:clarify` added to TECHNICIAN
- `request:close` and `request:reopen` added to COORDINATOR (SUPERVISOR already held them)

## Security and concurrency

- Authentication and permission middleware on every route; service-level ownership,
  assignment and request-visibility checks.
- Only the accepted assigned technician can record work, request clarification or submit a
  resolution.
- Only the owning requester can answer a clarification.
- Internal notes are filtered from requester views in work updates and work history.
- Zod validation, UUID parameter validation, strict field whitelists and safe error envelopes.
- Request-row locks plus conditional `updateMany` guards prevent concurrent double
  clarification responses and double resolution reviews.
- Transactions cover work, clarification, resolution, closure and reopening writes with
  their history and audit records.

## Notification integration points (Increment 6)

Created now where a helper exists:

- Clarification requested -> requester (`buildClarificationRequestedNotification`).
- Clarification answered -> technician (direct `createNotification`).
- Resolution submitted -> requester (`buildRequestResolvedNotification`).
- Closure -> requester (`REQUEST_CLOSED`).
- Reopening -> requester (`REQUEST_REOPENED`).

Still to wire in Increment 6: work update submitted, resolution approved, resolution
rejected. The Notifications **API** is not implemented.

## Frontend compatibility

The unified frontend currently calls no work-update, clarification or resolution endpoints,
so no existing contract is broken. Request list/detail/history contracts are unchanged.
The frontend's status label map does not include the newer statuses; it will display raw
values until updated (frontend was not modified).

## Files

**New**
- `src/validators/work.validator.ts`
- `src/repositories/work.repository.ts`
- `src/services/work.service.ts`
- `src/controllers/work.controller.ts`
- `src/routes/clarification.routes.ts`
- `src/routes/resolution.routes.ts`
- `prisma/migrations/20261217000000_service_work_models/migration.sql`
- `tests/unit/work.service.test.ts`
- `tests/unit/work.validator.test.ts`
- `tests/unit/work.routes.test.ts`

**Modified**
- `prisma/schema.prisma` (Clarification, Resolution, WorkUpdate fields/relations)
- `src/constants/permissions.ts`
- `src/domain/requestStatus.ts` (clarification/resume/review transitions)
- `src/routes/request.routes.ts`, `src/routes/index.ts`
- `tests/unit/request.routes.test.ts`

## Test status

Executed without a database:

- `npm run typecheck` - passed
- `npm run typecheck:test` - passed
- `npm run build` - passed
- `npm test` - see the completion report for the final count
- Backend lint - unavailable (no ESLint configuration)

Not executed: database integration tests (skipped without `TEST_DATABASE_URL`).
