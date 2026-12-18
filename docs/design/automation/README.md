# Screenshot Automation

## Current state
- The project has no Playwright/Puppeteer dependency.
- `capture-screenshots.mjs` is a reviewed **template**, not yet executed.
- In this session, screens were captured and reviewed with the in-app browser
  (login, forgot password, admin dashboard, users, service requests, password
  recovery, audit logs, admin profile and settings). The capture tool does not
  expose a file path in this environment, so the images could not be copied into
  `screenshots/`.

## Standard capture procedure
1. Start the backend (`cd backend && npm run dev`) and the frontend
   (`cd frontend && npm run dev`).
2. Use approved test accounts. Supply credentials only through environment
   variables (`CAMPSERVE_ACCOUNTS`), never in source or logs.
3. Viewports: desktop **1440×900**, mobile **390×844**.
4. Wait for fonts, images and animations; never capture a loading skeleton as a
   completed screen.
5. Capture dropdowns, dialogs and validation states separately.
6. Name files `<role>-<screen>.png` inside the matching area folder.

## Screenshot folders
`authentication/`, `shared/`, `system-admin/`, `student/`, `instructor/`,
`admin-staff/`, `coordinator/`, `technician/`, `supervisor/`, `management/`,
`responsive/`.
