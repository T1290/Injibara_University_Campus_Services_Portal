# Route Inventory (from `frontend/src/App.jsx`)

| Route | Screen | Access |
|---|---|---|
| `/` | Role-aware redirect | All |
| `/login` | Login | Public |
| `/forgot-password` | Forgot Password (email or University ID, reason dropdown, message) | Public |
| `/reset-password?token=` | Reset Password (verifying, invalid, expired, used, form, success) | Public |
| `/first-login` | First-login password setup (dormant under the current policy) | Authenticated |
| `/choose-role` | Workspace chooser for multi-role accounts | Authenticated |
| `/unauthorized` | Unauthorized | Authenticated |
| `/profile` | Profile (identity header, personal/university/account cards, avatar, edit dialog, email editor for SYSTEM_ADMIN) | Authenticated |
| `/settings` | Settings (account info, password change, notification preferences, language, admin sidebar preference) | Authenticated |
| `/notifications` | Notifications inbox | Authenticated |
| `/workspace` | Role workspace shell / admin dashboard | Authenticated |
| `/workspace/users` | Users & Roles | SYSTEM_ADMIN |
| `/workspace/requests` | Service Requests monitoring | SYSTEM_ADMIN |
| `/workspace/categories` | Service Categories | SYSTEM_ADMIN |
| `/workspace/services` | Services | SYSTEM_ADMIN |
| `/workspace/teams` | Service Teams | SYSTEM_ADMIN |
| `/workspace/locations` | Campus Locations | SYSTEM_ADMIN |
| `/workspace/announcements` | Announcements | SYSTEM_ADMIN |
| `/workspace/password-recovery` | Password Recovery Requests | SYSTEM_ADMIN |
| `/workspace/notifications` | Admin notifications | SYSTEM_ADMIN |
| `/workspace/reports` | Reports & Analytics | SYSTEM_ADMIN |
| `/workspace/audit-logs` | Audit Logs | SYSTEM_ADMIN |
| `/workspace/settings` | Settings inside the admin shell | SYSTEM_ADMIN |
| `*` | Not Found | Public |

Total: 24 routes.
