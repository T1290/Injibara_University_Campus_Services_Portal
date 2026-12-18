# Component Inventory & Design Tokens

## Tokens (`frontend/src/index.css`)
- **Brand greens:** inu-50 `#f0fdf6` … inu-600 `#0ba56a`, inu-700 `#006045`, inu-900 `#064534`, inu-950 `#032b21`.
- **Gold:** gold-100 `#faf1c8`, gold-400 `#EAB308`, gold-600 `#a87f1d`.
- **Semantic:** canvas `#F4F7F6`, ink `#10233F`, primary green `#064E3B`, deep green `#043F30`, secondary green `#087A55`, hover green `#075C43`, light green `#EAF5EF`, UI border `#E2E8F0`, secondary text `#64748B`.
- **Typography:** Plus Jakarta Sans 400/500/600/700/800.
- **Shadows:** `panel`, `lift`, `card`.
- **Animations:** `slide-up`, `fade-in`, notification/modal enter, skeleton shimmer.
- **Component classes:** `.table-shell`, `.field-label`, `.link`, `.surface-card`, `.surface-card-interactive`, `.btn-press`, `.inu-notif-enter`, `.inu-modal-enter`, `.inu-skeleton`.

## Shared components
| Component | File | Variants |
|---|---|---|
| Button | `components/ui/Button.jsx` | primary, secondary, subtle, gold, banner, danger, ghost; sm/md/lg/icon; loading |
| Alert | `components/ui/Alert.jsx` | error, success, info; dismissible |
| Badge / StatusBadge | `components/ui/Badge.jsx`, `AdminUi.jsx` | status and entity tones |
| Card (+Header/Body) | `components/ui/Card.jsx` | surface |
| Input / Select / Textarea / Field | `components/ui/FormField.jsx` | default, invalid, disabled |
| Modal | `components/ui/Modal.jsx` | sm/md/lg/xl |
| PageHeader | `components/ui/PageHeader.jsx` | with eyebrow/actions |
| LoadingState / EmptyState / Pagination | `components/ui/*`, `AdminUi.jsx` | — |
| NotificationBell | `components/notifications/NotificationBell.jsx` | unread badge, dropdown |
| UserAvatar | `components/ui/UserAvatar.jsx` | circle/square; sm/md/lg; image or initials fallback |
| RoleWorkspaceLayout | `layouts/RoleWorkspaceLayout.jsx` | sidebar expanded/collapsed, mobile drawer |
| AdminLayout | `components/admin/AdminLayout.jsx` | sidebar groups, header menus |

## Navigation items
- **Admin sidebar:** Dashboard, Service Requests, Service Categories, Services, Service Teams, Campus Locations, Users & Roles, Announcements, Password Recovery, Notifications, Audit Logs, Reports & Analytics, My Profile, Settings.
- **Requester:** Dashboard, Submit Request, My Requests, Notifications, My Profile, Settings.
- **Coordinator/Technician/Supervisor/Management:** role-specific workspace anchors, Notifications, My Profile, Settings.
