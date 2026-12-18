# API Test Report

Date: 19 December 2026
Artifacts: `postman/INU-CampServe-API.postman_collection.json`, `postman/INU-CampServe-Local.postman_environment.json`, `API-ENDPOINT-INVENTORY.md`

## Coverage summary
| Metric | Value |
|---|---|
| API endpoints implemented under `/api/v1` | **108** (across 12 routers) |
| Endpoints included in the Postman collection | **108** (plus 5 negative authentication checks = 113 requests, 14 folders) |
| Endpoints executed through Postman | **0** |
| Endpoints exercised by the automated backend suites | The API is exercised end to end by **476 passing backend tests** (supertest against the real Express app and PostgreSQL) |
| Failed tests | **0** in the backend suite; not applicable for Postman |

## Collection validation
The collection was parsed and validated programmatically as valid Postman v2.1 JSON: 14 folders, 113 requests, every request generated from an actual Express route definition. It has **not** been imported or executed in Postman, because neither Postman nor Newman is installed in this environment.

## Untested endpoints and reasons
All requests in the collection are marked **NOT EXECUTED IN POSTMAN**. The collection exists and is importable, but running it requires Postman (desktop/web) or Newman, a live backend, test credentials and identifier values. The underlying endpoints are covered by the automated backend suites across authentication, RBAC, requests workflow, notifications, profile/settings, password recovery, recovery inbox, identity management, administration, catalog and reports.

## Authorization coverage
All eight roles (SYSTEM_ADMIN, STUDENT, INSTRUCTOR, ADMIN_STAFF, COORDINATOR, TECHNICIAN, SUPERVISOR, MANAGEMENT) were verified in the automated backend suites and in a browser matrix (8/8). In Postman, role switching is manual: log in as the target role and re-run a folder (see the guide).

## Known defects
No open application defects were found by these checks. Collection limitations:
- Write requests outside the main workflows use `{}` placeholder bodies that must be completed from the validator schemas.
- No `refreshToken` variable exists because no refresh endpoint is implemented.

## How to run
See `POSTMAN-TESTING-GUIDE.md`: import both JSON files, select the environment, log in with a test account, then run the folders in the documented order.
