# Backend Architecture

```mermaid
flowchart TD
  HTTP["Express HTTP server"] --> MW["Helmet / CORS / Morgan / JSON / URL-encoded parsing"]
  MW --> ROUTES["Route modules"]
  ROUTES --> AUTHM["Authenticate"]
  ROUTES --> AUTHZ["Permission authorization"]
  ROUTES --> VALID["Zod request validation"]
  VALID --> CTRL["Controllers"]
  AUTHZ --> CTRL
  CTRL --> DOMAIN["Domain and lifecycle rules"]
  DOMAIN --> SVC["Application services"]
  SVC --> PRISMA["Prisma client"]
  PRISMA --> PG[("PostgreSQL")]
  SVC --> NOTIFY["Notification delivery"]
  SVC --> AUDIT["Audit logging"]
  SVC --> UPLOAD["Validated attachment storage"]
  CTRL --> ERR["Standard API error handler"]
```

The route modules are grouped around authentication, administration, catalog (categories, services, teams, locations), requests, attachments, assignments, work/resolutions, notifications, notices, and reports.
