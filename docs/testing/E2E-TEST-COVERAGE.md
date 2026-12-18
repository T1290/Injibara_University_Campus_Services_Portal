# E2E Test Coverage Matrix

## By role (desktop project)
| Role | Login | Dashboard | Sidebar | Profile | Settings |
|---|---|---|---|---|---|
| SYSTEM_ADMIN | PASS | PASS | PASS | PASS | PASS |
| STUDENT | PASS | PASS | PASS | PASS | PASS |
| INSTRUCTOR | PASS | PASS | PASS | PASS | PASS |
| ADMIN_STAFF | PASS | PASS | PASS | PASS | PASS |
| COORDINATOR | PASS | PASS | PASS | PASS | PASS |
| TECHNICIAN | PASS | PASS | PASS | PASS | PASS |
| SUPERVISOR | PASS | PASS | PASS | PASS | PASS |
| MANAGEMENT | PASS | PASS | PASS | PASS | PASS |

## By module
| Module | Coverage |
|---|---|
| Authentication (valid, invalid, empty, visibility toggle, logout, protected routes) | COVERED - PASS |
| Role access matrix (8 roles) | COVERED - PASS |
| Administrator dashboard (activity visible, Recent Service Requests absent, Service Requests module reachable) | COVERED - PASS |
| Profile (single My Profile entry, sections, admin Edit Email, student restriction) | COVERED - PASS |
| Forgot Password UI (reason dropdown populates/replaces/clears, custom text) | COVERED - PASS |
| Forgot Password generic confirmation (status role + generic message + spam guidance) | COVERED - PASS |
| Administrative modules (announcements, locations, reports, password recovery, notifications, users) | COVERED - PASS |
| Responsive layout (laptop, tablet, mobile: no horizontal overflow, drawer navigation, profile) | COVERED - PASS (3/3) |
| Service request lifecycle | NOT COVERED (backend integration tests) |
| Coordinator / technician / supervisor workflow actions | NOT COVERED |
| Notification interactions | NOT COVERED |
| Campus location CRUD | NOT COVERED |
| Announcements CRUD | NOT COVERED |
| Reports filtering | NOT COVERED |
