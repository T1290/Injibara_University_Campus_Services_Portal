# INU CampServe API Endpoint Inventory

Generated from `backend/src/routes/*.routes.ts` (Express route definitions) and verified against the generated Postman collection.

Base URL: `{{baseUrl}}/api/v1` (default `http://localhost:4000/api/v1`).

## Authentication

| Method | Path | Auth |
|---|---|---|
| POST | `/auth/login` | Bearer token |
| POST | `/auth/first-login/change-password` | Bearer token |
| POST | `/auth/forgot-password` | Bearer token |
| GET | `/auth/reset-password/validate` | Bearer token |
| POST | `/auth/reset-password` | Bearer token |
| GET | `/auth/me` | Bearer token |
| POST | `/auth/logout` | Bearer token |
| POST | `/auth/change-password` | Bearer token |
| POST | `/auth/login` | Public |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Public |
| GET | `/auth/me` | Bearer token |

## User management

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/users` | Bearer token |
| POST | `/admin/users` | Bearer token |
| GET | `/admin/users/{{userId}}` | Bearer token |
| PATCH | `/admin/users/{{userId}}` | Bearer token |
| PATCH | `/admin/users/{{userId}}/status` | Bearer token |
| PUT | `/admin/users/{{userId}}/roles` | Bearer token |
| POST | `/admin/users/{{userId}}/reset-link` | Bearer token |
| GET | `/admin/users` | Bearer token |

## Profiles and settings

| Method | Path | Auth |
|---|---|---|
| GET | `/users/me/profile` | Bearer token |
| PATCH | `/users/me/profile` | Bearer token |
| GET | `/users/me/profile/avatar` | Bearer token |
| POST | `/users/me/profile/avatar` | Bearer token |
| DELETE | `/users/me/profile/avatar` | Bearer token |
| GET | `/users/me/settings` | Bearer token |
| PATCH | `/users/me/settings` | Bearer token |

## Password recovery

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/password-recovery-requests` | Bearer token |
| GET | `/admin/password-recovery-requests/{{requestId}}` | Bearer token |
| PATCH | `/admin/password-recovery-requests/{{requestId}}` | Bearer token |

## Service requests

| Method | Path | Auth |
|---|---|---|
| POST | `/clarifications/{{clarificationId}}/respond` | Bearer token |
| POST | `/requests/` | Bearer token |
| GET | `/requests/` | Bearer token |
| GET | `/requests/{{requestId}}/history` | Bearer token |
| POST | `/requests/{{requestId}}/attachments` | Bearer token |
| GET | `/requests/{{requestId}}/attachments` | Bearer token |
| GET | `/requests/{{requestId}}/attachments/{{attachmentId}}/download` | Bearer token |
| POST | `/requests/{{requestId}}/assignments/reassign` | Bearer token |
| POST | `/requests/{{requestId}}/assignments` | Bearer token |
| GET | `/requests/{{requestId}}/assignments` | Bearer token |
| POST | `/requests/{{requestId}}/work-updates` | Bearer token |
| GET | `/requests/{{requestId}}/work-updates` | Bearer token |
| POST | `/requests/{{requestId}}/clarifications` | Bearer token |
| GET | `/requests/{{requestId}}/clarifications` | Bearer token |
| POST | `/requests/{{requestId}}/resolutions` | Bearer token |
| GET | `/requests/{{requestId}}/resolutions` | Bearer token |
| POST | `/requests/{{requestId}}/close` | Bearer token |
| POST | `/requests/{{requestId}}/reopen` | Bearer token |
| GET | `/requests/{{requestId}}/work-history` | Bearer token |
| GET | `/requests/{{requestId}}` | Bearer token |
| PATCH | `/requests/{{requestId}}` | Bearer token |
| POST | `/requests/{{requestId}}/cancel` | Bearer token |
| POST | `/resolutions/{{resolutionId}}/approve` | Bearer token |
| POST | `/resolutions/{{resolutionId}}/reject` | Bearer token |

## Service categories

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/categories` | Bearer token |
| POST | `/admin/categories` | Bearer token |
| PATCH | `/admin/categories/{{categoryId}}` | Bearer token |
| GET | `/catalog/categories` | Bearer token |

## Services

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/services` | Bearer token |
| POST | `/admin/services` | Bearer token |
| PATCH | `/admin/services/{{serviceId}}` | Bearer token |
| GET | `/catalog/services` | Bearer token |

## Service teams

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/teams` | Bearer token |
| POST | `/admin/teams` | Bearer token |
| PATCH | `/admin/teams/{{teamId}}` | Bearer token |
| GET | `/admin/teams/{{teamId}}/members` | Bearer token |
| PUT | `/admin/teams/{{teamId}}/members` | Bearer token |
| GET | `/catalog/teams` | Bearer token |
| GET | `/catalog/teams/{{teamId}}/technicians` | Bearer token |

## Campus locations

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/locations` | Bearer token |
| POST | `/admin/locations` | Bearer token |
| PATCH | `/admin/locations/{{locationId}}` | Bearer token |
| GET | `/catalog/locations` | Bearer token |

## Notifications

| Method | Path | Auth |
|---|---|---|
| GET | `/notifications/` | Bearer token |
| GET | `/notifications/unread-count` | Bearer token |
| PATCH | `/notifications/read-all` | Bearer token |
| POST | `/notifications/read-all` | Bearer token |
| PATCH | `/notifications/{{notificationId}}/read` | Bearer token |

## Announcements

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/notices` | Bearer token |
| POST | `/admin/notices` | Bearer token |
| GET | `/admin/notices/{{noticeId}}` | Bearer token |
| PATCH | `/admin/notices/{{noticeId}}` | Bearer token |
| PATCH | `/admin/notices/{{noticeId}}/publish` | Bearer token |
| PATCH | `/admin/notices/{{noticeId}}/status` | Bearer token |
| GET | `/notices/` | Bearer token |

## Audit logs

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/audit-logs` | Bearer token |

## Role-specific operations

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/overview` | Bearer token |
| GET | `/admin/roles` | Bearer token |
| GET | `/admin/requests` | Bearer token |
| GET | `/admin/requests/{{requestId}}` | Bearer token |
| GET | `/assignments/my` | Bearer token |
| GET | `/assignments/` | Bearer token |
| POST | `/assignments/` | Bearer token |
| GET | `/assignments/{{assignmentId}}/history` | Bearer token |
| GET | `/assignments/{{assignmentId}}` | Bearer token |
| POST | `/assignments/{{assignmentId}}/reassign` | Bearer token |
| PATCH | `/assignments/{{assignmentId}}/accept` | Bearer token |
| POST | `/assignments/{{assignmentId}}/accept` | Bearer token |
| PATCH | `/assignments/{{assignmentId}}/decline` | Bearer token |
| POST | `/assignments/{{assignmentId}}/decline` | Bearer token |

## Reports

| Method | Path | Auth |
|---|---|---|
| GET | `/admin/reports` | Bearer token |
| GET | `/admin/reports/export` | Bearer token |
| GET | `/reports/overview` | Bearer token |
| GET | `/reports/requests` | Bearer token |
| GET | `/reports/requests/by-status` | Bearer token |
| GET | `/reports/requests/by-category` | Bearer token |
| GET | `/reports/requests/by-location` | Bearer token |
| GET | `/reports/requests/trends` | Bearer token |
| GET | `/reports/assignments` | Bearer token |
| GET | `/reports/technician-performance` | Bearer token |
| GET | `/reports/resolution-performance` | Bearer token |
| GET | `/reports/service-performance` | Bearer token |
| GET | `/reports/export` | Bearer token |

**Total requests in the collection:** 113 (108 implemented endpoints plus 5 negative authentication checks).
