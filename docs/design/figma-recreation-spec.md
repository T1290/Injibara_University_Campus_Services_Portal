# INU CampServe — Figma Recreation Specification

> **Status:** the Figma file itself has NOT been created (no Figma access in this
> environment). This document is the complete, verified specification for
> building it: screen inventory, design tokens, page structure, components and
> prototype flows, all extracted from the running React application.

## 1. Figma project structure (12 pages)

1. **Design System** — colors, type scale, spacing, radii, shadows, icons, core components.
2. **Authentication** — login, forgot password, reset password, first login, role selection, unauthorized, not found.
3. **System Administrator** — admin shell and all administration modules.
4. **Student** — requester workspace, request form, request detail.
5. **Instructor** — requester workspace (role-specific copy).
6. **Administrative Staff** — requester workspace (role-specific copy).
7. **Service Desk Coordinator** — dispatch workspace, assignment form, queue.
8. **Service Technician** — assigned work, work updates, clarifications, resolution form.
9. **Service Supervisor** — oversight workspace, resolution review, reports.
10. **University Management** — institutional insight and reports.
11. **Shared Components** — header, sidebar, tables, badges, modals, empty/loading/error states.
12. **User Flows and Prototypes** — clickable flows listed in section 6.

## 2. Routes and screens (from `frontend/src/App.jsx`)

| Route | Screen | Access |
|---|---|---|
| `/` | Redirect (role-aware) | All |
| `/login` | Login (email + password, show/hide) | Public |
| `/forgot-password` | Forgot Password (email or University ID, reason dropdown, message) | Public |
| `/reset-password?token=` | Reset Password (verifying / invalid / expired / used / form / success) | Public |
| `/first-login` | Mandatory first-login password setup | Authenticated, pending change |
| `/choose-role` | Workspace role chooser (multi-role accounts) | Authenticated |
| `/unauthorized` | Unauthorized page | Authenticated |
| `/profile` | Profile (identity header, personal/university/account info, avatar, edit dialog) | Authenticated |
| `/settings` | Settings (account info, password change, notification preferences, language, admin sidebar preference) | Authenticated |
| `/notifications` | Notifications inbox (list, pagination, mark read / read all) | Authenticated |
| `/workspace` | Role workspace shell | Authenticated |
| `/workspace/users` | Users & Roles management | SYSTEM_ADMIN |
| `/workspace/requests` | Service Requests monitoring table (7 columns) | SYSTEM_ADMIN |
| `/workspace/categories` | Service Categories | SYSTEM_ADMIN |
| `/workspace/services` | Services | SYSTEM_ADMIN |
| `/workspace/teams` | Service Teams | SYSTEM_ADMIN |
| `/workspace/locations` | Campus Locations | SYSTEM_ADMIN |
| `/workspace/announcements` | Announcements / service notices | SYSTEM_ADMIN |
| `/workspace/password-recovery` | Password Recovery Requests inbox | SYSTEM_ADMIN |
| `/workspace/notifications` | Admin notifications | SYSTEM_ADMIN |
| `/workspace/reports` | Reports & Analytics | SYSTEM_ADMIN |
| `/workspace/audit-logs` | Audit Logs | SYSTEM_ADMIN |
| `/workspace/settings` | Settings inside admin shell | SYSTEM_ADMIN |
| `*` | Not Found | Public |

## 3. Role dashboards

| Role | Workspace component | Key sections |
|---|---|---|
| SYSTEM_ADMIN | `AdminLayout` + overview | KPI cards, analytics summary, recent system activity |
| STUDENT / INSTRUCTOR / ADMIN_STAFF | `StudentWorkspace` (requester) | Welcome banner, quick actions, request stats, recent requests, notifications, my requests with filters, submit-request modal, request detail modal |
| COORDINATOR | `CoordinatorWorkspace` | Dispatch queue, awaiting assignment, assigned work, request filters, assign/reassign form |
| TECHNICIAN | `TechnicianWorkspace` | Assigned work, accept/decline, work updates, clarification, resolution submission |
| SUPERVISOR | `SupervisorWorkspace` | Oversight KPIs, request table, resolution review, escalation, reports |
| MANAGEMENT | `ManagementWorkspace` | Institutional KPIs, reports overview (read-only) |

## 4. Design system (extracted from `frontend/src/index.css` and components)

**Colors**
- Brand green scale `inu-50 … inu-950` (e.g. `inu-600 #0ba56a`, `inu-700 #006045`, `inu-900 #064534`).
- Gold scale `gold-50 … gold-900` (`gold-400 #EAB308` used for the accent).
- Semantic: canvas `#F4F7F6`, ink `#10233F`, primary green `#064E3B`, deep green `#043F30`, secondary green `#087A55`, hover green `#075C43`, light green `#EAF5EF`, UI border `#E2E8F0`, secondary text `#64748B`.

**Typography** — Plus Jakarta Sans; weights 400/500/600/700/800; page titles 2xl–3xl bold, card titles base bold, body sm, labels 11–13 px semibold uppercase with letter spacing.

**Radii** — `rounded-lg` (8) for chips/icon buttons, `rounded-xl` (12) for inputs/buttons, `rounded-2xl` (16) for cards, `rounded-[20px]` for auth cards, `rounded-full` for pills.

**Shadows** — `panel`, `lift`, `card` (defined as Tailwind theme tokens), plus input inset shadow.

**Core components** — Button (primary, secondary, subtle, gold, banner, danger, ghost; sm/md/lg/icon; loading), Input, Select, Textarea, Field (label/hint/error), Card (+ Header/Body), Badge (tones), StatusBadge, Alert (error/success/info), Modal, Pagination, EmptyState, LoadingState, PageHeader, Tabs, Breadcrumb, StatCard, FilterBar.

**Navigation** — role sidebar (collapsible, mobile drawer), header (logo, search, notifications bell, profile menu), breadcrumbs.

**States** — loading skeletons, empty states, inline validation, success banners, error alerts, disabled controls.

## 5. Frames to build per page

For each screen: desktop frame **1440×900**, tablet **1024×768**, mobile **390×844**; include default, empty, loading and error variants where the application implements them. Name frames `Role / Screen / State`.

## 6. Prototype flows (Figma interactions)

1. Login → role dashboard.
2. Dashboard → Service Requests → request detail.
3. Requester: submit service request (modal) → my requests → detail → cancel.
4. Coordinator: queue → assign team/technician → request becomes ASSIGNED.
5. Technician: accept → work update → clarification → submit resolution.
6. Supervisor: resolution review → approve → close request.
7. Profile → edit profile → avatar upload.
8. Forgot password → confirmation → reset link page → new password → success → login.
9. Admin: password recovery inbox → request detail → status update.
10. Admin: users & roles → create user → one-time credentials dialog.

## 7. QA checklist

- Compare every frame with the running application (layout, typography, colors, spacing, icons, navigation, tables, forms, role differences).
- Do not invent screens or features.
- Keep component variants in sync with the real UI.

## 8. Deliverables that could not be produced here

- The Figma project link (no Figma access).
- Figma frames, components, prototype wiring and comparison screenshots.
Everything above is ready to be transferred into Figma.
