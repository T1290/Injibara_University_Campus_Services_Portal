# Screen Inventory

Viewport: desktop 1440×900 (`-desktop`), mobile 390×844 (`-mobile`).
States captured only where the application implements them.

## Authentication (`screenshots/authentication/`)
| Screen | Route | File | States |
|---|---|---|---|
| Login | `/login` | `login-desktop.png` | default, validation error, invalid credentials |
| Forgot Password | `/forgot-password` | `forgot-password-desktop.png` | default, reason selected, confirmation |
| Reset Password | `/reset-password?token=` | `reset-password-*.png` | verifying, form, invalid/expired token, success |
| Role chooser | `/choose-role` | `role-chooser.png` | multi-role accounts |
| Unauthorized | `/unauthorized` | `unauthorized.png` | — |

## Shared (`screenshots/shared/`)
Header, sidebar (expanded/collapsed), mobile drawer, account dropdown, Notification bell (open), Notifications page, Profile page (`profile-<role>-desktop.png`), Edit Profile dialog, avatar preview, Settings page, modals, empty/loading/error states.

## Role dashboards (`screenshots/<role>/`)
| Role | Account | File |
|---|---|---|
| SYSTEM_ADMIN | TUT MACHAR | `system-admin/admin-dashboard.png` |
| STUDENT | NARDOS DAGNACHEW | `student/student-dashboard.png` |
| INSTRUCTOR | MESERET ABIYE | `instructor/instructor-dashboard.png` |
| ADMIN_STAFF | ABEBE ALEMU | `admin-staff/admin-staff-dashboard.png` |
| COORDINATOR | ETSEGENET BIMREW | `coordinator/coordinator-dashboard.png` |
| TECHNICIAN | SAMUEL MEZIGEBU | `technician/technician-dashboard.png` |
| SUPERVISOR | MEQKUANINT GETAHUN | `supervisor/supervisor-dashboard.png` |
| MANAGEMENT | GENET ABEBAW | `management/management-dashboard.png` |

## Administration (`screenshots/system-admin/`)
`admin-users-list.png`, `admin-user-create.png`, `admin-user-detail.png`, `admin-service-requests.png`, `admin-categories.png`, `admin-services.png`, `admin-teams.png`, `admin-locations.png`, `admin-announcements.png`, `admin-password-recovery.png`, `admin-password-recovery-detail.png`, `admin-audit-logs.png`, `admin-reports.png`.

## Service request workflow
Requester: submit request modal, my requests list, request detail, cancel dialog.
Coordinator: dispatch queue, assign modal. Technician: assigned work, accept, work update, clarification, resolution. Supervisor: oversight table, resolution review. States: SUBMITTED → UNDER_REVIEW → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED (plus AWAITING_INFORMATION, REOPENED, REJECTED, CANCELLED).

## Profile management
Profile overview (all roles), edit dialog, photo upload/replace/remove, administrator email editor.

## Responsive (`screenshots/responsive/`)
`login-mobile.png`, `student-dashboard-mobile.png`, `admin-users-mobile.png`, mobile navigation drawer.
