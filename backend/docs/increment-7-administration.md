# Increment 7 - Administration Management

## Status

Implemented: user administration, role assignment, account status management, admin overview,
audit-log review, service-category/location/team administration with team memberships, and
read-only administrative request monitoring. Notices and reports are outside this increment.
Database integration tests remain blocked.

## Endpoints

All under `/api/v1/admin`, authenticated. Permissions in brackets.

| Method | Path | Permission |
|---|---|---|
| GET | `/overview` | `admin:overview` |
| GET | `/roles` | `admin:roles` |
| GET | `/audit-logs` | `admin:audit` |
| GET | `/users` | `admin:users` |
| POST | `/users` | `admin:users` |
| GET | `/users/:userId` | `admin:users` |
| PATCH | `/users/:userId` | `admin:users` |
| PATCH | `/users/:userId/status` | `admin:users` |
| PUT | `/users/:userId/roles` | `admin:roles` |
| POST | `/users/:userId/password-reset` | `admin:password-reset` |
| POST | `/password-resets/:resetCodeId/invalidate` | `admin:password-reset` |
| GET/POST | `/categories` | `admin:categories` |
| PATCH | `/categories/:categoryId` | `admin:categories` |
| GET/POST | `/locations` | `admin:locations` |
| PATCH | `/locations/:locationId` | `admin:locations` |
| GET/POST | `/teams` | `admin:teams` |
| PATCH | `/teams/:teamId` | `admin:teams` |
| GET/PUT | `/teams/:teamId/members` | `admin:teams` |
| GET | `/requests`, `/requests/:requestId` | `admin:requests` |

User list query: `page`, `pageSize`, `q`, `role`, `status`.
Audit query: `page`, `pageSize`, `q`, `entityType`, `from`, `to`.
Admin request query: request filters plus `teamId`.

## Role matrix

| Role | Administration |
|---|---|
| SYSTEM_ADMIN | Users, roles, overview, audit logs, categories, locations, teams/memberships, read-only requests, password reset |
| COORDINATOR / SUPERVISOR | No account administration; existing notice/report permissions only |
| MANAGEMENT | No administration (reporting is Increment 8) |
| STUDENT / INSTRUCTOR / ADMIN_STAFF / TECHNICIAN | No administration |

`SYSTEM_ADMIN` still receives no coordinator or technician operational permissions.

## User-management behaviour

- Create account with hashed initial password, at least one validated role and optional profile fields.
- Safe user projection: no password hash, token or reset code is returned.
- Profile update whitelists full name, email, university ID, phone and department.
- Email changes increment `tokenVersion`, revoking existing sessions.
- Status changes and role changes also increment `tokenVersion`.
- Administrators cannot change their own status or roles.
- The last active `SYSTEM_ADMIN` cannot be deactivated or stripped of the role.
- Multi-role accounts remain supported; role replacement is transactional and audited.

## Audit coverage

User creation, profile update, activation/deactivation, role assignment/removal, category and
location creation/update, team update, team-membership update and reset initiation (existing).
Metadata is sanitised; passwords, hashes, tokens and reset codes are never recorded.

## Frontend compatibility

Matched contracts: user list/detail/create/update/status/roles, roles list, overview payload,
audit-log list, category/location/team list and updates, team `assignedMembers` and
`activeAssignments`, admin request list/detail.

Documented gaps (frontend not modified):
- `/admin/notices` (announcements) is not implemented in this increment.
- `/admin/reports` and `/admin/reports/export` belong to Increment 8.
- The frontend's admin settings page uses the existing change-password endpoint.

## Database changes

Additive migration `20261218000000_service_location_audit_actions` adding
`SERVICE_LOCATION_CREATED` and `SERVICE_LOCATION_UPDATED` audit actions. It is **not applied**.
No other schema change was needed; existing models cover users, roles, categories, locations,
teams, memberships and audit logs.

## Test status

- `npm run typecheck` - passed
- `npm run typecheck:test` - passed
- `npm run build` - passed
- `npm test` - 322 passed, 30 skipped (completion report)
- Backend lint - unavailable (no ESLint configuration)
