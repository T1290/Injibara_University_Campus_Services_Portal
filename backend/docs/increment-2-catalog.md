# Increment 2 - Catalog and Reference Data

## Status

Implemented: read-only catalog APIs, team membership schema (migration created but **not applied**),
unit tests and route-protection test. Database integration tests remain blocked without
PostgreSQL credentials.

## Endpoints

All endpoints require `Authorization: Bearer <token>` and the `catalog:read` permission
(granted to all eight roles).

| Method | Path | Response data |
|---|---|---|
| GET | `/api/v1/catalog/categories` | `{ categories: [{ id, code, name, description, sortOrder }] }` |
| GET | `/api/v1/catalog/locations` | `{ locations: [{ id, name, building, block, description }] }` |
| GET | `/api/v1/catalog/teams` | `{ teams: [{ id, name, description, categoryId, category }] }` |
| GET | `/api/v1/catalog/teams/:teamId/technicians` | `{ technicians: [{ id, fullName, email, universityId, department }] }` |

Envelope: `{ "success": true, "data": ... }`, matching the existing authentication API.

Errors:
- `401 UNAUTHENTICATED` / `INVALID_TOKEN` / `TOKEN_REVOKED` from the auth middleware.
- `403 FORBIDDEN` when the role lacks `catalog:read`.
- `400 VALIDATION_ERROR` for a non-UUID team ID.
- `404 SERVICE_TEAM_NOT_FOUND` for an unknown or inactive team.

## Behaviour decisions

- Only **active** categories, locations and teams are returned by catalog endpoints.
  Administrative endpoints (a later increment) will return inactive records too.
- Team technicians are active users who hold the active `TECHNICIAN` role **and** have an active
  `ServiceTeamMembership` in that team.
- Location returns structured fields only; request submission still requires precise
  `locationText` as approved.
- No personal contact data beyond university email/ID is exposed.

## Schema

`ServiceTeamMembership` was approved and added:

- Model: `prisma/schema.prisma`
- Migration: `prisma/migrations/20261215000000_service_team_memberships/migration.sql`
- Constraints: unique `(service_team_id, technician_id)`, index `(technician_id, is_active)`,
  cascading foreign keys to teams and users.
- The initial migration is unchanged.
- **The new migration has not been applied to PostgreSQL.**

## Files

- `src/repositories/catalog.repository.ts`
- `src/services/catalog.service.ts`
- `src/controllers/catalog.controller.ts`
- `src/routes/catalog.routes.ts`
- `src/routes/index.ts` (catalog mounted at `/api/v1/catalog`)
- `tests/unit/catalog.test.ts`

## Test status

Executed without a database:

- Catalog service unit tests (mocked repository): returned payloads, unknown team 404,
  technician lookup delegation, error propagation.
- Route protection: unauthenticated `GET /catalog/categories` returns `401` without querying
  the database.

Not executed:

- End-to-end catalog tests against PostgreSQL (no credentials / test database).
- Role-by-role catalog access tests (blocked by the same database dependency).
