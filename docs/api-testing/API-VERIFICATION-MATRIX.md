# API Verification Matrix (108 handlers)

Generated from `backend/src/routes/*.routes.ts`. Permissions are the exact `PERMISSIONS.*` tokens in each route's middleware chain (or inherited from `router.use`). Every row is **NOT VERIFIED** until executed against a working backend - none are claimed as tested here.

| Method | Endpoint | Auth | Required permission(s) | Expected response | Verification status |
|---|---|---|---|---|---|
| `GET` | `/api/v1/admin/overview` | Authenticated | ADMIN_OVERVIEW | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/roles` | Authenticated | ADMIN_ROLES | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/audit-logs` | Authenticated | ADMIN_AUDIT | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/users` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/admin/users` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/users/:userId` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/users/:userId` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/users/:userId/status` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `PUT` | `/api/v1/admin/users/:userId/roles` | Authenticated | ADMIN_ROLES | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/admin/users/:userId/reset-link` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/password-recovery-requests` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/password-recovery-requests/:requestId` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/password-recovery-requests/:requestId` | Authenticated | ADMIN_USERS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/categories` | Authenticated | ADMIN_CATEGORIES | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/admin/categories` | Authenticated | ADMIN_CATEGORIES | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/categories/:categoryId` | Authenticated | ADMIN_CATEGORIES | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/services` | Authenticated | ADMIN_SERVICES | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/admin/services` | Authenticated | ADMIN_SERVICES | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/services/:serviceId` | Authenticated | ADMIN_SERVICES | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/locations` | Authenticated | ADMIN_LOCATIONS | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/admin/locations` | Authenticated | ADMIN_LOCATIONS | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/locations/:locationId` | Authenticated | ADMIN_LOCATIONS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/teams` | Authenticated | ADMIN_TEAMS | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/admin/teams` | Authenticated | ADMIN_TEAMS | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/teams/:teamId` | Authenticated | ADMIN_TEAMS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/teams/:teamId/members` | Authenticated | ADMIN_TEAMS | Standard envelope | NOT VERIFIED |
| `PUT` | `/api/v1/admin/teams/:teamId/members` | Authenticated | ADMIN_TEAMS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/reports` | Authenticated | ADMIN_REPORTS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/reports/export` | Authenticated | REPORT_EXPORT | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/notices` | Authenticated | ADMIN_NOTICES | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/admin/notices` | Authenticated | ADMIN_NOTICES | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/notices/:noticeId` | Authenticated | ADMIN_NOTICES | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/notices/:noticeId` | Authenticated | ADMIN_NOTICES | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/notices/:noticeId/publish` | Authenticated | NOTICE_PUBLISH | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/admin/notices/:noticeId/status` | Authenticated | NOTICE_PUBLISH | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/requests` | Authenticated | ADMIN_REQUESTS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/admin/requests/:requestId` | Authenticated | ADMIN_REQUESTS | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/assignments/my` | Authenticated | REQUEST_READ_ASSIGNED | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/assignments/` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/assignments/` | Authenticated | REQUEST_ASSIGN | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/assignments/:assignmentId/history` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/assignments/:assignmentId` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/assignments/:assignmentId/reassign` | Authenticated | REQUEST_ASSIGN | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/assignments/:assignmentId/accept` | Authenticated | ASSIGNMENT_RESPOND | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/assignments/:assignmentId/accept` | Authenticated | ASSIGNMENT_RESPOND | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/assignments/:assignmentId/decline` | Authenticated | ASSIGNMENT_RESPOND | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/assignments/:assignmentId/decline` | Authenticated | ASSIGNMENT_RESPOND | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/auth/login` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/auth/first-login/change-password` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/auth/forgot-password` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/auth/reset-password/validate` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/auth/reset-password` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/auth/me` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/auth/logout` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/auth/change-password` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/catalog/categories` | Authenticated | CATALOG_READ | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/catalog/locations` | Authenticated | CATALOG_READ | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/catalog/teams` | Authenticated | CATALOG_READ | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/catalog/services` | Authenticated | CATALOG_READ | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/catalog/teams/:teamId/technicians` | Authenticated | CATALOG_READ | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/clarifications/:clarificationId/respond` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/notices/` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/notifications/` | Authenticated | NOTIFICATION_READ_OWN | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/notifications/unread-count` | Authenticated | NOTIFICATION_READ_OWN | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/notifications/read-all` | Authenticated | NOTIFICATION_READ_OWN | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/notifications/read-all` | Authenticated | NOTIFICATION_READ_OWN | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/notifications/:notificationId/read` | Authenticated | NOTIFICATION_READ_OWN | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/overview` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/requests` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/requests/by-status` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/requests/by-category` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/requests/by-location` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/requests/trends` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/assignments` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/technician-performance` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/resolution-performance` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/service-performance` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/reports/export` | Authenticated | REPORT_EXPORT | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/` | Authenticated | REQUEST_CREATE | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId/history` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/attachments` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId/attachments` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId/attachments/:attachmentId/download` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/assignments/reassign` | Authenticated | REQUEST_ASSIGN | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/assignments` | Authenticated | REQUEST_ASSIGN | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId/assignments` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/work-updates` | Authenticated | REQUEST_WORK | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId/work-updates` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/clarifications` | Authenticated | REQUEST_CLARIFY | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId/clarifications` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/resolutions` | Authenticated | REQUEST_RESOLVE | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId/resolutions` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/close` | Authenticated | REQUEST_CLOSE | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/reopen` | Authenticated | REQUEST_REOPEN | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId/work-history` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/requests/:requestId` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/requests/:requestId` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/requests/:requestId/cancel` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/resolutions/:resolutionId/approve` | Authenticated | RESOLUTION_REVIEW | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/resolutions/:resolutionId/reject` | Authenticated | RESOLUTION_REVIEW | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/users/me/profile` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/users/me/profile` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/users/me/profile/avatar` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `POST` | `/api/v1/users/me/profile/avatar` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `DELETE` | `/api/v1/users/me/profile/avatar` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `GET` | `/api/v1/users/me/settings` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
| `PATCH` | `/api/v1/users/me/settings` | Authenticated | session-based (service enforces) | Standard envelope | NOT VERIFIED |
