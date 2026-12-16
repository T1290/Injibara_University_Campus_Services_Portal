# Backend Architecture

```mermaid
flowchart TD
  HTTP["Express HTTP server"] --> MW["Helmet / CORS / Morgan / JSON / Cookies"]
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
  CTRL --> ERR["Standard API error handler"]
```

The route modules are grouped around authentication, administration, catalog, requests, assignments, work/resolutions, notifications, notices, and reports.
