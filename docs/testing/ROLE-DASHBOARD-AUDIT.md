# Role Dashboard Audit

| Role | Workspace | Navigation source | Verified state |
|---|---|---|---|
| SYSTEM_ADMIN | `AdminLayout` | 13 admin modules + My Profile + Settings | Functional (browser verified) |
| STUDENT / INSTRUCTOR / ADMIN_STAFF | `StudentWorkspace` | Dashboard, Submit Request, My Requests, Notifications, My Profile, Settings | Functional (browser verified) |
| COORDINATOR | `CoordinatorWorkspace` | Dashboard, Awaiting Assignment, Assigned Work, **Reports**, Notifications, My Profile, Settings | **Reports is a dead link** |
| TECHNICIAN | `TechnicianWorkspace` | Role anchors, Notifications, My Profile, Settings | Functional (browser verified) |
| SUPERVISOR | `SupervisorWorkspace` | Role anchors, Notifications, My Profile, Settings | Functional (browser verified) |
| MANAGEMENT | `ManagementWorkspace` | Role anchors, Notifications, My Profile, Settings | Functional (browser verified) |

## Coordinator dashboard defects (verified in source)
1. **Dead Reports link** - `{ href: '#reports', label: 'Reports' }` (line 305) and the quick action "Coordination reports" (line 363) point at `#reports`, but only `#overview`, `#awaiting-assignment` and `#assigned-work` exist.
2. **No dedicated Review Requests page** in the navigation; review actions are only reachable through request details (to be confirmed).
3. Assignment workflow completeness still needs verification against the running app.

## Non-coordinator roles
Their dashboards were verified functional in earlier browser testing. No defect is reported for them in this audit.
