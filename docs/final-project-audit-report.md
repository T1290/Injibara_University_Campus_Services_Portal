# INU CampServe — Final Project Audit Report

Project 8: Campus Services Request Management System · Injibara University
Stack: React 19 + Vite + Tailwind 4 · Express + TypeScript · PostgreSQL + Prisma 6 · JWT + bcrypt
Audit basis: the repository and running application. The approved SRS itself was not available in this environment, so traceability below is against the Project 8 requirements in the official project brief.

Statuses: PASS · FAIL · PARTIAL · NOT VERIFIED · NOT APPLICABLE

## 1. Functional verification

| Module | Status | Evidence |
|---|---|---|
| Authentication (email login, logout, JWT, tokenVersion) | PASS | `tests/integration/auth.test.ts`; browser role matrix |
| First-login lifecycle (dormant under current policy) | PASS | `tests/integration/identity.test.ts` |
| Password recovery (hashed token, 20 min, single use, sessions revoked) | PASS | `tests/integration/passwordRecovery.test.ts` |
| Recovery inbox (message persisted, admin notified, statuses, audit) | PASS | `tests/integration/recoveryInbox.test.ts` |
| RBAC across 8 roles | PASS | permission tests; browser matrix 8/8 |
| Service catalog (categories, services, teams, locations) | PASS | `tests/unit/catalog.test.ts`, admin API tests |
| Service request workflow (submit → review → assign → work → resolve → close) | PASS | `tests/integration/workflow.test.ts` (17 tests) |
| Notifications (creation, read, preferences) | PASS | notification tests; profile/settings tests |
| Profile and Settings | PASS | `tests/integration/profileSettings.test.ts` (24 tests, all 8 roles) |
| Administrative management (users, roles, statuses, reports, audit) | PASS | `tests/unit/admin.test.ts`, `admin.test.ts` integration |
| Reports and export | PASS | `tests/unit/report.test.ts`, workflow test |
| Frontend ↔ backend persistence | PASS | integration suites run against PostgreSQL |

## 2. Requirements traceability matrix (Project 8 brief)

| Requirement | Implementation | Test evidence | Status |
|---|---|---|---|
| User authentication and role management | `auth.service`, `authenticate`, `authorizePermission`, admin users API/UI | auth + permission tests, browser matrix | PASS |
| Service category and service information management | `catalog.*`, `admin.*`, AdminCategories/Services pages | catalog tests, admin services test | PASS |
| Submission of service requests | `request.service`, requester workspace | workflow tests | PASS |
| Descriptions, priorities, optional attachments | request validator; attachment service/UI | attachments unit test; workflow upload test | PASS |
| Request assignment and status tracking | `assignment.service`, `work.service`, state machine | workflow tests | PASS |
| Search and filtering (category, date, status) | request list query; requester/admin filters | workflow filtering test | PASS |
| Comments / progress updates | work updates, clarifications, timeline | workflow tests | PASS |
| Notifications and administrative reports | `notification.service`, `report.service`, bell/inbox | notification + report tests | PASS |
| Email delivery of recovery links | `email.service` (console/ethereal/smtp) | Ethereal E2E verified; SMTP blocked | PARTIAL |
| Consistent UI, validation, loading/empty/error states | shared components across pages | lint, tests, browser checks | PASS |
| Session handling, server-side authorization | JWT + permissions middleware | auth/permission tests | PASS |
| Persistent storage, relationships, validation | Prisma/PostgreSQL | full integration suites | PASS |
| Reporting and in-app notifications | reports API + notification inbox | report/notification tests | PASS |
| Error handling and security practices | error middleware, Zod, Helmet, rate limiting | code review, tests | PASS |
| HTTPS for public deployment | not deployed | — | NOT VERIFIED |

## 3. Security verification

| Area | Status | Notes |
|---|---|---|
| Authentication | PASS | bcrypt (cost 12), JWT bearer, tokenVersion revocation |
| Authorization | PASS | Backend permission checks on every protected route |
| Role permissions | PASS | 8 roles, last-administrator protection |
| Input validation | PASS | Zod on bodies/queries; UUID params |
| Password handling | PASS | Hashes only; no plaintext returned |
| Session management | PASS | Logout/password change revoke tokens |
| File uploads | PASS | MIME + size validation, generated names, access checks |
| Sensitive data exposure | PASS | No password hashes or raw tokens in responses |
| Secrets in Git | FAIL | `backend/backend.env` was tracked (now untracked); its DB password remains in Git history → rotate |
| Rate limiting | PASS (limited) | In-memory, per process |
| CORS / security headers | PASS | Allow-listed origin, Helmet |

## 4. Database verification

| Check | Status | Evidence |
|---|---|---|
| Migrations consistent | PASS | `prisma migrate status` up to date |
| Relationships / constraints | PASS | FK/orphan checks returned 0 orphans |
| Data integrity | PASS | Unique constraints tested (email, university ID, token hash) |
| Account status | PASS | 32 active manifest accounts, 1 SYSTEM_ADMIN |
| Historical records | PASS | Requests, notifications, 460+ audit rows preserved |
| No destructive reset performed | PASS | Only documented deletions (cleared requests per instruction) |

## 5. User interface verification

| Check | Status | Notes |
|---|---|---|
| Eight role dashboards | PASS | Browser matrix: login, dashboard, sidebar, notifications, profile, settings, admin-URL protection, logout (8/8) |
| Shared components | PASS | Header, sidebar, profile, settings, notifications verified |
| Profile pictures | PASS | Avatar upload/replace/remove + header sync verified in the browser |
| Forms, tables, filters | PASS | User Management table and filters verified in the browser |
| Error / empty / loading states | PARTIAL | Implemented; not exhaustively captured |
| Responsive layouts | NOT VERIFIED | No viewport control in the available browser tooling |

## 6. Figma and design documentation

| Item | Status | Notes |
|---|---|---|
| Editable Figma project | FAIL | Does not exist; no Figma access in this environment |
| Design specification | PASS | `docs/design/figma-recreation-spec.md` |
| Screen / route / component inventories | PASS | `docs/design/inventory/*` |
| Exported screenshots | FAIL | Captured in-session but the tool exposed no file path to export them |

## 7. Testing

| Suite | Status | Result |
|---|---|---|
| Backend TypeScript | PASS | `tsc` clean |
| Backend tests | PASS | 476/476 |
| Frontend tests | PASS | 121/121 |
| Production build | PASS | `vite build` |
| End-to-end workflow (HTTP + PostgreSQL) | PASS | recovery, workflow, inbox, identity suites |
| CI workflow | PASS | `.github/workflows/ci.yml` |
| Browser testing | PASS (manual) | Role matrix and key screens verified |
| Formal test plan document | PARTIAL | Suites exist; no separate test-plan document |

## 8. Submission readiness

| Deliverable | Status | Notes |
|---|---|---|
| Final SRS | NOT VERIFIED | Not in the repository or this environment |
| Requirements traceability matrix | PARTIAL | Section 2 traces the brief; SRS-level IDs not verified |
| UML diagrams | PARTIAL | Architecture/ER/flow diagrams (Mermaid) exist; use-case/class/sequence diagrams absent |
| Database ER diagram | PASS | Mermaid ER in `docs/architecture/database-architecture.md` |
| Testing report | PARTIAL | Automated results exist; no formal report |
| User manual | FAIL | Missing |
| Architecture documentation | PASS | `docs/architecture/*` |
| Source code | PASS | Organized frontend/backend |
| Database setup instructions | PASS | README + `.env.example` + migrations + seed |
| Database backup | FAIL | No dump/backup artifact |
| Working demonstration | PASS | Runs locally; no deployed URL |
| Figma project | FAIL | Does not exist |
| Presentation materials | NOT VERIFIED | Not in the repository |

## 9. Summary

**1. Overall project readiness: PARTIAL.** The application itself is functionally complete, integrated, secure in its core controls, and well tested. The academic submission package is incomplete (Figma, user manual, backup, SRS, presentation).

**2. Critical remaining defects**
- Database password present in Git history (`backend/backend.env`) → rotate the PostgreSQL password and consider history cleanup.
- No Figma project, which the instructor explicitly requires.
- SMTP is unconfigured, so real password-recovery emails cannot be delivered.

**3. Non-critical remaining tasks**
- Write the user manual and formal testing report.
- Produce a database backup and deployment instructions/URL.
- Complete UML use-case/class/sequence diagrams.
- Capture responsive screenshots (needs a viewport-capable browser).
- Prepare the presentation.

**4. Exact submission checklist**
- [x] Working software application (local)
- [x] Source code in a shared Git repository with history
- [x] README with setup/configuration instructions
- [x] `.env.example` without secrets
- [x] Database schema, migrations and seed scripts
- [x] Backend and frontend automated tests
- [x] CI workflow configuration
- [x] Architecture documentation and ER diagram
- [ ] Final SRS
- [ ] Requirements traceability matrix with SRS identifiers
- [ ] UML design diagrams (use case, class, sequence)
- [ ] Testing report
- [ ] User manual
- [ ] Database backup
- [ ] Deployed application and address
- [ ] Figma UI/UX project
- [ ] Presentation materials

**5. Ready for presentation and defense?** The **application demonstration is ready** (all eight roles work, the workflow is complete, and the tests pass). Full submission is **not yet ready** until the Figma project, user manual, SRS-level traceability, backup and presentation materials are completed.
