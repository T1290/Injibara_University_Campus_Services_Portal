# Software Testing & Quality Assurance Audit

Project: INU CampServe · Audit date: 19 December 2026 · Read-only audit; no application code or database was modified.

## 1. Test infrastructure inventory

| Capability | Implementation | Status |
|---|---|---|
| Backend test runner | Vitest 2 + Supertest | PRESENT |
| Backend tests | 36 files (unit, route, foundation, integration) | PRESENT |
| Backend last recorded result | 476/476 passing (before the database incident); current run not re-executed in this audit | HISTORICAL |
| Backend type checking | `tsc --noEmit`, `tsc -p tsconfig.test.json` | PRESENT |
| Frontend unit tests | Node `node --test`, 10 files, 121 tests | PRESENT |
| E2E framework | `@playwright/test` (Chromium), 8 specs in `frontend/e2e` | PRESENT |
| E2E viewports | 4 projects: 1440x900, 1366x768, 1024x768, 390x844 | PRESENT |
| E2E last recorded result | 26/26 passing | HISTORICAL |
| Load/destructive tests | None (by design) | NOT APPLICABLE |
| Mocks / fixtures | Repository and service mocks in unit tests; auth fixture for E2E | PRESENT |
| Coverage configuration | Not configured (no coverage thresholds or reports) | MISSING |
| CI workflow | `.github/workflows/ci.yml`: backend typecheck + tests; frontend lint + tests + build | PRESENT |
| Test database isolation | Fail-closed guard in `backend/tests/setup.ts` (requires explicit `TEST_DATABASE_URL`, allow-list, rejects `inu_campserve`) | PRESENT (type-checked; not executed since implementation) |
| Dedicated test database | `inu_campserve_test_ci` | PRESENT |
| Postman API collection | `docs/api-testing` (113 requests) | PRESENT (not executed) |

## 2. Functional coverage

Legend: COVERED (automated), PARTIAL, NOT COVERED.

### Authentication
| Area | Backend tests | E2E | Status |
|---|---|---|---|
| Login / logout / revoked session | auth integration suite | auth.spec | COVERED |
| Invalid / missing credentials | auth suite | auth.spec | COVERED |
| JWT validation / unauthorized access | auth + route tests | auth.spec protected routes | COVERED |
| Role & permission enforcement | permission tests + RBAC probes | roles.spec (8 roles) | COVERED |
| Password recovery / reset | passwordRecovery suite, recoveryInbox suite | forgot-password.spec | COVERED |
| Session expiry (JWT lifetime) | Not directly tested | NOT COVERED |

### User management
| Area | Coverage | Status |
|---|---|---|
| Create / update / roles / status | admin unit + integration suites | COVERED |
| Deactivation & last-admin protection | admin suite | COVERED |
| Profile management, avatar | profileSettings suite (8 roles) | COVERED |
| User-specific access restrictions | profileSettings + RBAC probes | COVERED |
| Admin user-management E2E (browser) | roles.spec + admin module smoke | PARTIAL |

### Service request management
| Area | Coverage | Status |
|---|---|---|
| Submission → review → assign → work → resolve → approve → close | workflow integration suite (17 tests) | COVERED (API level) |
| Invalid status transitions | workflow suite | COVERED |
| Filtering / search / priority / dates | workflow suite | COVERED |
| Attachments | attachments unit + workflow upload test | PARTIAL |
| Clarifications / resolution review | workflow suite | COVERED |
| Browser-level request lifecycle | No E2E spec yet | NOT COVERED |

### Administrative modules
| Module | Automated coverage | Status |
|---|---|---|
| Service categories / services | catalog + admin suites | COVERED |
| Teams / memberships | admin suite | COVERED |
| Campus locations | admin + catalog suites | COVERED |
| Announcements / notices | notice tests | COVERED |
| Notifications | notification tests + E2E admin smoke | COVERED |
| Reports | report suite | COVERED |
| Audit logs | admin suite | COVERED |
| Settings / preferences | profileSettings suite | COVERED |
| Password recovery inbox | recoveryInbox suite (7 tests) | COVERED |

### Other functionality
| Area | Coverage | Status |
|---|---|---|
| Search & filtering | backend suites | COVERED |
| Dashboard statistics | report + admin tests | COVERED |
| Error handling & validation | validator/route tests | COVERED |
| Responsive interfaces | E2E at 4 viewports (layout checks only) | PARTIAL |
| Accessibility | No automated audit | NOT COVERED |

## 3. Security testing audit

| Area | Evidence | Status |
|---|---|---|
| Broken access control / IDOR | Probe matrix: `/users/me/*` session-derived; admin 403 for 7 roles | VERIFIED in prior assessment |
| Unauth API access | 401 probes | VERIFIED |
| Privilege escalation | Student role-change rejected | VERIFIED |
| JWT validation / revocation | Auth suite + probes | VERIFIED |
| Input validation | Zod validators + malformed input probes | VERIFIED |
| SQL injection | Prisma parameterized queries; payload probes | VERIFIED |
| XSS | React auto-escaping; no `dangerouslySetInnerHTML` | VERIFIED (static) |
| File upload validation | MIME/size probes | VERIFIED |
| Sensitive data leakage | No password/hash in responses; 404 JSON without stacks | VERIFIED |
| Password handling | bcrypt hashes only | VERIFIED |
| Rate limiting | 429 probe (in-memory limitation SEC-07 accepted) | VERIFIED |
| CORS / security headers | Helmet + allow-list probes | VERIFIED |
| Git-history credential exposure | SEC-01 open - rotate exposed password / history cleanup | OPEN |
| Dependency advisories | SEC-05/SEC-06 open (Prisma CLI, dev tools) | OPEN |

## 4. Quality assessment

| Check | Result |
|---|---|
| Backend TypeScript | Compiles (verified repeatedly; last recorded run clean) |
| Frontend production build | Passes (last recorded run) |
| Frontend ESLint | Pre-existing errors remain in untouched files under the strict config |
| Coverage metrics | Not measured |
| Test documentation | Test suites exist; no consolidated test plan/report until `docs/testing` |

## 5. QA plan and priorities

1. Re-baseline the backend suite now that PostgreSQL is available: `cd backend; npm test` (test DB only, fail-closed guard active).
2. Re-run Playwright across all four projects: `cd frontend; $env:E2E_ACCOUNTS=...; npx playwright test`.
3. Add E2E specs for the service-request lifecycle, notifications interactions, announcements/locations CRUD and report filtering.
4. Add JWT expiry testing (short-lived tokens in a test config).
5. Configure coverage reporting (Vitest `--coverage`, c8 for the frontend) and record baselines.
6. Add an accessibility check (axe-core in Playwright) for the main pages.
7. Resolve SEC-01 (credential) and disposition SEC-05/SEC-06.
8. Execute the Postman collection once the environment is set.

## 6. Findings summary
- Strong automated coverage exists across authentication, RBAC, the request lifecycle, administration, recovery, profile/settings and security probes, with CI configured and a dedicated, now fail-closed test database.
- Gaps: no browser test of the request lifecycle, no JWT-expiry test, no coverage metrics, no accessibility checks, limited responsive assertions.
- Current runtime state: frontend (5173), backend (4000) and PostgreSQL (5432) are running; `GET /health` returns 200. A fresh full test execution was **not** performed during this audit.
