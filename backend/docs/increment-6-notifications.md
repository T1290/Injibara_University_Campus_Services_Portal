# Increment 6 - Notification Management System

## Status

Implemented: the in-app notification API, transactional event integration across request,
assignment and work flows, recipient fan-out, ownership enforcement and unit tests.
No schema change was required. Database integration tests remain blocked.

## API endpoints

All require authentication and `notification:read:own`; every query is scoped to the
authenticated user.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/notifications` | Paginated own notifications, newest first |
| GET | `/api/v1/notifications/unread-count` | `{ unreadCount }` |
| PATCH | `/api/v1/notifications/:notificationId/read` | Mark one own notification read |
| PATCH | `/api/v1/notifications/read-all` | Mark all own notifications read |
| POST | `/api/v1/notifications/read-all` | Frontend-compatible alias of the above |

List query: `page`, `pageSize` (max 100), `unread`, `isRead`, `type`.
List data: `{ items, pagination: { page, pageSize, total, totalPages }, unreadCount }`.

Marking a notification that does not exist **or belongs to another user** returns the
same `404 NOTIFICATION_NOT_FOUND` response, so ownership is not disclosed.

## Event coverage

| Event | Recipient | Type | Implemented |
|---|---|---|---|
| Request submitted | Active coordinators (actor excluded) | `REQUEST_SUBMITTED` | Yes |
| Request reviewed | Requester | `REQUEST_STATUS_CHANGED` | Yes |
| Request cancelled | Requester (if not actor) | `REQUEST_STATUS_CHANGED` | Yes |
| Request rejected | Requester | `REQUEST_REJECTED` | Yes |
| Request reopened | Requester | `REQUEST_REOPENED` | Yes |
| New assignment | Assigned technician (if not actor) | `REQUEST_ASSIGNED` | Yes |
| Assignment accepted | Assigning coordinator (if not actor) | `REQUEST_STATUS_CHANGED` (payload event) | Yes |
| Assignment declined | Assigning coordinator (if not actor) | `REQUEST_STATUS_CHANGED` (payload event) | Yes |
| Assignment reassigned | New technician (if not actor) | `REQUEST_REASSIGNED` | Yes |
| Work update submitted | Requester, non-internal updates only | `GENERAL` (payload event) | Yes |
| Clarification requested | Requester | `REQUEST_CLARIFICATION_REQUESTED` | Yes |
| Clarification answered | Requesting technician | `REQUEST_CLARIFICATION_RESPONDED` | Yes |
| Resolution submitted | Requester + reviewers (coordinators/supervisors) | `REQUEST_RESOLVED` | Yes |
| Resolution approved | Submitting technician | `REQUEST_STATUS_CHANGED` (payload event) | Yes |
| Resolution rejected | Submitting technician + requester | `REQUEST_STATUS_CHANGED` (payload event) | Yes |
| Request closed | Requester | `REQUEST_CLOSED` | Yes |

## Recipient-selection rules

- Recipients always come from trusted database relations or the authenticated token,
  never from request input.
- Role fan-out is used only for "request submitted" (coordinators) and "resolution
  submitted" (coordinators + supervisors). Only `ACTIVE` accounts with active roles are
  selected, results are de-duplicated, and the acting user is excluded.
- Direct recipients are the requester, the assigned technician or the assigning
  coordinator, depending on the event.

## Transaction and delivery reliability

- Every business-event notification is written with the existing Prisma transaction
  client (`tx`) inside the same transaction as the business change. A failed operation
  rolls back its notifications.
- Unit tests assert that failed request creation does not notify coordinators, and that a
  notification persistence failure propagates so the transaction can roll back.
- No queue, outbox or external delivery exists. Reliability is limited to transactional
  database persistence: once committed, each event creates its notification rows once.
  There is no retry mechanism for post-commit delivery because there is no post-commit
  delivery. If external channels are added later, an outbox will be required.

## Role and privacy enforcement

- Notification ownership is per `userId` from the JWT; Coordinator, Supervisor and
  System Administrator roles do not grant access to other users' notifications.
- All eight roles can read and manage only their own notifications.
- Messages contain concise text and public request references; no passwords, tokens,
  reset codes, internal technician notes or unnecessary personal data.
- Text is stripped of control characters and bounded before storage. Payloads are built
  server-side from references, statuses and event names.

## Frontend compatibility

- `GET /notifications` matches the unified frontend's `data.items`, `data.unreadCount`
  and `data.pagination` expectations.
- `PATCH /notifications/:id/read` matches.
- The frontend uses `POST /notifications/read-all`; the documented canonical route is
  `PATCH`, and both are supported.
- The frontend does not yet call `/notifications/unread-count`; the endpoint returns
  `{ unreadCount }`.
- The frontend does not yet deep-link notifications to requests; payloads include
  `referenceNumber` and `requestId` for a future link.
- No frontend file was modified.

## Database changes

None. The existing `Notification` model already supports the feature. The enum lacks
dedicated values for work-update, assignment-accepted/declined and request-cancelled
notifications; these are represented with existing types plus a payload `event`. A future
additive enum migration may split them.

## Files

**New**
- `src/validators/notification.validator.ts`
- `src/repositories/notification.repository.ts`
- `src/controllers/notification.controller.ts`
- `src/routes/notification.routes.ts`
- `tests/unit/notification.api.test.ts`
- `tests/unit/notification.delivery.test.ts`

**Modified**
- `src/services/notification.service.ts` (API reads, fan-out helpers, new templates)
- `src/services/request.service.ts`
- `src/services/assignment.service.ts`
- `src/services/work.service.ts`
- `src/routes/index.ts`
- `tests/unit/request.service.test.ts`, `tests/unit/work.service.test.ts`

## Test status

- `npm run typecheck` - passed
- `npm run typecheck:test` - passed
- `npm run build` - passed
- `npm test` - 297 passed, 30 skipped (reported in the completion report)
- Backend lint - unavailable (no ESLint configuration)
