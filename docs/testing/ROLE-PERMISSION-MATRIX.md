# Role Permission Matrix

Source of truth: `backend/src/constants/permissions.ts` and `backend/src/constants/roles.ts` (enforced server-side by `authorizePermission`).

| Capability | SY Admin | Student | Instructor | Admin Staff | Coordinator | Technician | Supervisor | Management |
|---|---|---|---|---|---|---|---|---|
| Authenticate / own profile | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Submit service requests | No | Yes | Yes | Yes | No | No | No | No |
| Read own requests | - | Yes | Yes | Yes | - | - | - | - |
| Read assigned requests | No | No | No | No | No | Yes | No | No |
| Read all requests | No | No | No | No | Yes | No | No | No |
| Read oversight (all) | No | No | No | No | No | No | Yes | No |
| Admin request visibility | Yes | No | No | No | No | No | No | No |
| Review requests | No | No | No | No | Yes | No | No | No |
| Change priority | No | No | No | No | Yes | No | No | No |
| Assign / reassign | No | No | No | No | Yes | No | No | No |
| Respond to assignment | No | No | No | No | No | Yes | No | No |
| Record work updates | No | No | No | No | No | Yes | No | No |
| Request clarification | No | No | No | No | Yes | Yes | No | No |
| Submit resolution | No | No | No | No | No | Yes | No | No |
| Review resolutions | No | No | No | No | Yes | No | Yes | No |
| Escalate | No | No | No | No | No | Yes | Yes | No |
| Close / reopen | No | No | No | No | Close, Reopen | No | Yes | No |
| Cancel requests | No | Yes | Yes | Yes | Yes | No | Yes | No |
| Feedback | No | Yes | Yes | Yes | No | No | No | No |
| Read catalog | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Manage catalog | Yes | No | No | No | No | No | No | No |
| Read notifications | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Publish notices | Yes | No | No | No | Yes | No | Yes | No |
| Operational reports | No | No | No | No | Yes | No | Yes | No |
| Management reports | No | No | No | No | No | No | No | Yes |
| Administrate users / roles / audit / export | Yes | No | No | No | No | No | No | No |

Notes: the SYSTEM_ADMIN holds administrative permissions only; it does not inherit coordinator or technician operational permissions.

# Role Dashboard Audit

| Role | Workspace | Navigation source | Verified state |
|---|---|---|---|
| SYSTEM_ADMIN | `AdminLayout` | 13 admin modules + My Profile + Settings | Functional (browser verified) |
| STUDENT / INSTRUCTOR / ADMIN_STAFF | `StudentWorkspace` | Dashboard, Submit Request, My Requests, Notifications, My Profile, Settings | Functional (browser verified) |
| COORDINATOR | `CoordinatorWorkspace` | Dashboard, Awaiting Assignment, Assigned Work, **Reports**, Notifications, My Profile, Settings | **Reports is a dead link** (see below) |
| TECHNICIAN | `TechnicianWorkspace` | Role workspace anchors, Notifications, My Profile, Settings | Functional (browser verified) |
| SUPERVISOR | `SupervisorWorkspace` | Role workspace anchors, Notifications, My Profile, Settings | Functional (browser verified) |
| MANAGEMENT | `ManagementWorkspace` | Role workspace anchors, Notifications, My Profile, Settings | Functional (browser verified) |

## Coordinator dashboard defects (verified in source)
1. **Dead Reports link** - the sidebar item `{ href: '#reports', label: 'Reports' }` (line 305) and the quick action "Coordination reports" (line 363) both point at `#reports`, but the page only defines `id="overview"`, `id="awaiting-assignment"` and `id="assigned-work"`. Nothing happens when they are used.
2. **No dedicated Review Requests page** - the navigation has no review item; review actions are only reachable through request details (to be confirmed in the detail flow).
3. Work assignment relies on the existing assignment endpoints through the request details; the workflow's completeness still needs verification against the running app.

# Coordinator Dashboard Implementation

Status: **PENDING** - the audit above was required first, and the implementation has not been started or claimed.

Planned work (next phase):
1. Add a real Reports section to `CoordinatorWorkspace` using the existing operational report endpoints (`/api/v1/reports/overview`, `/assignments`, `/service-performance`, etc.), so both `#reports` links land on live data.
2. Verify and complete the review workflow (approve/reject) in request details against coordinator permissions.
3. Verify the assignment workflow end to end (eligible technician list, assignment persistence, history).
4. Add Playwright coverage and re-run the suites.
