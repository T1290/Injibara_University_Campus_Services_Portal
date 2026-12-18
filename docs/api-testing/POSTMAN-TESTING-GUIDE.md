# Postman Testing Guide — INU CampServe API

## Prerequisites
1. PostgreSQL is running and `backend/.env` is configured.
2. Migrations and seed have been applied:
   ```powershell
   cd backend
   npm run prisma:migrate:deploy
   npm run prisma:seed
   ```
3. The backend is running: `cd backend; npm run dev` → `http://localhost:4000`.

## Import
1. In Postman: **Import** → select both files from `docs/api-testing/postman/`:
   - `INU-CampServe-API.postman_collection.json`
   - `INU-CampServe-Local.postman_environment.json`
2. Select the **INU CampServe Local** environment (top-right selector).

## Variables
| Variable | Purpose |
|---|---|
| `baseUrl` | API origin (`http://localhost:4000`) |
| `accessToken` | Set automatically by `POST /auth/login` |
| `userId` | Set automatically by login; also used for `/admin/users/:userId` |
| `loginEmail` / `loginPassword` | Credentials for a **test** account (never commit real ones) |
| `newPassword` | Used by the change-password and reset-password requests |
| `resetToken` | Raw token from a recovery link (development mail preview) |
| `requestId`, `recoveryRequestId`, `categoryId`, `serviceId`, `teamId`, `locationId`, `assignmentId`, `notificationId`, `noticeId`, `resolutionId`, `clarificationId`, `attachmentId` | Identifiers copied from list responses for dependent requests |

There is no `refreshToken`: the API issues a single access token (no refresh endpoint is implemented).

## Recommended run order
1. **Authentication** → run `POST /auth/login` first. It captures `accessToken` and `userId`.
2. **User management** → `GET /admin/users` returns the list; copy an id into `userId` when testing by-path requests.
3. **Profiles and settings**, **Notifications**, **Password recovery**, **Reports**.
4. **Service categories / Services / Service teams / Campus locations** → read the catalog first and copy ids into the matching variables.
5. **Service requests** → create a request (`POST /requests`), copy its id into `requestId`, then follow the workflow:
   submit → assign (`POST /requests/:requestId/assignments`) → accept (`PATCH /assignments/:assignmentId/accept`) → work update → clarification → resolution → approve (`POST /resolutions/:resolutionId/approve`) → close.
6. **Role-specific operations** and **Announcements**.

## Role switching (authorization checks)
The collection uses whichever account produced `accessToken`. To test another role, log in as that role's test account (or replace `accessToken` manually), then re-run the folder. Negative checks are included in the collection:
- invalid login,
- missing credentials,
- `/auth/me` without a token,
- `/auth/me` with an invalid token,
- `/admin/users` with a non-administrator token.

## Test-data safety
- Use only designated test accounts and clearly named test records.
- Never run destructive requests against production data; the collection contains no delete-user or database-reset requests.
- Clean up only records created by your test run (for example, cancel a test request) and only when authorized.

## Request bodies
`POST`/`PATCH` requests carry example bodies for the main workflows; other write requests start with `{}` and must be completed from the endpoint's validation schema in `backend/src/validators/`.

## Automated assertions
Every request checks the expected success status, a response time below 2 s, and JSON content type. Login captures the token; list endpoints assert their paginated shape.
