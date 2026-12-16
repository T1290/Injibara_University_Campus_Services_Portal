# Increment 3 - Service Request Management

## Status

Implemented: request submission, listing, detail, controlled updates, cancellation, history,
validation, access policies and unit tests. No schema change was made in this increment.
Database integration tests remain blocked (no PostgreSQL credentials / `TEST_DATABASE_URL`).

## Endpoints

All routes are mounted at `/api/v1/requests` and require authentication.

| Method | Path | Access |
|---|---|---|
| POST | `/` | `request:create` (requester roles only) |
| GET | `/` | Any request read permission; results are scoped |
| GET | `/:requestId` | Request visibility policy |
| PATCH | `/:requestId` | Field-specific rules in the service |
| POST | `/:requestId/cancel` | Owner or coordinator/supervisor, cancellable state |
| GET | `/:requestId/history` | Request visibility policy |

Envelope: `{ success: true, data }` or `{ success: false, error: { code, message, details? } }`.

### Response data

- Create/update/cancel/detail: `{ request }`
- List: `{ items, pagination: { page, pageSize, total, totalPages } }`
- History: `{ history: [ ...chronological events ] }`

The frontend contract (`frontend/src/services/assignmentApi.js`) for `POST /requests`,
`GET /requests` and `GET /requests/:requestId` is preserved (`data.request`,
`data.items`, `data.pagination`).

## Access scoping

| Role(s) | List scope |
|---|---|
| STUDENT, INSTRUCTOR, ADMIN_STAFF | Own requests |
| COORDINATOR, SUPERVISOR | All requests (oversight) |
| TECHNICIAN | Requests currently assigned to them |
| SYSTEM_ADMIN | All requests (administrative read only) |
| MANAGEMENT | Denied on request routes |

Detail/history use the shared access policy: OWN, ASSIGNED, OVERSIGHT, ADMIN or NONE.
SYSTEM_ADMIN receives read visibility only, never assignment/work/close actions.

## Creation rules

- The requester is always the authenticated user; `requesterId`, `status`, reference and
  assignment fields are stripped from input (no mass assignment).
- Category must exist and be active; an optional campus location must exist and be active.
- Reference: `INU-<year>-<6 digits>` via the shared generator, with retry on reference
  unique-constraint collisions only.
- Initial status `SUBMITTED`, with an initial `StatusHistory` row.
- Request, history and audit rows are written in one transaction.

## Update rules

- Owner: title, description, location text, category, structured location and priority,
  only while `SUBMITTED`/`UNDER_REVIEW` and with no active assignment.
- Coordinator (`request:priority`): priority changes, with a required reason.
- Review-stage status changes only: `SUBMITTED->UNDER_REVIEW`,
  `UNDER_REVIEW->AWAITING_INFORMATION`, `AWAITING_INFORMATION->UNDER_REVIEW`,
  `UNDER_REVIEW->REJECTED`, `REOPENED->UNDER_REVIEW`.
- Assignment/work/resolution transitions are rejected with `409 WORKFLOW_STEP_UNAVAILABLE`
  so they cannot bypass their dedicated workflow records.
- Technician, supervisor and system administrator metadata edits are denied.
- Every status change writes `StatusHistory`; priority/detail changes are audited.

## Cancellation semantics

Increment 3 originally recorded cancellation as `REJECTED` because the schema had no
cancellation status. **Increment 4 introduced the dedicated `CANCELLED` request status**
(additive, unapplied migration `20261216000000_cancelled_request_status`). `REJECTED` is now
reserved for actual rejection. The cancellation reason is stored in `StatusHistory.reason`
and the audit log; the schema still has no dedicated cancellation-reason column, so
`rejectionReason` is no longer used for cancellations.

## Files

- `src/validators/request.validator.ts`
- `src/repositories/request.repository.ts`
- `src/services/request.service.ts`
- `src/controllers/request.controller.ts`
- `src/routes/request.routes.ts`
- `src/routes/index.ts` (mount `/requests`)
- `src/repositories/catalog.repository.ts` (category/location lookups)
- `tests/unit/request.validator.test.ts`
- `tests/unit/request.service.test.ts`
- `tests/unit/request.routes.test.ts`

## Test status

Executed without a database:

- Validators: create/update/cancel/list, bounds, UUIDs, mass-assignment stripping.
- Create: owner submission, optional location, role denial for five non-requester roles,
  invalid category/location, reference-collision retry, non-reference conflict.
- List: scope for all seven request-reading roles (and management denial), filters,
  pagination, sort, repository errors.
- Detail: owner, other requester (IDOR), assigned/other technician, coordinator,
  supervisor, administrator, management denial, 404.
- Update: owner pre/post assignment, race lock, coordinator priority with/without reason,
  technician/admin denial, review transition, assignment transition refusal, invalid
  transition, clarification requirement, rejection reason, no-op.
- Cancel: owner, coordinator, post-assignment refusal, unauthorized roles, 404.
- History: chronological timeline, internal-note filtering for owners, technician visibility,
  unauthorized/404.
- Routes: all six endpoints reject unauthenticated requests with 401.

Not executed: database integration tests (skipped without `TEST_DATABASE_URL`).
