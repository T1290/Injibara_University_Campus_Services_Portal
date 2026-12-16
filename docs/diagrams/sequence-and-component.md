# Sequence and Component Diagrams

## Authentication sequence

```mermaid
sequenceDiagram
  actor User
  participant SPA as React SPA
  participant API as Express API
  participant Auth as Auth Controller
  participant DB as PostgreSQL

  User->>SPA: Enter credentials
  SPA->>API: POST /api/v1/auth/login
  API->>Auth: Validate and authenticate
  Auth->>DB: Read user, roles, password hash
  DB-->>Auth: User profile
  Auth-->>API: JWT, user and roles
  API-->>SPA: Login payload
  SPA->>SPA: Restore / select workspace role
  SPA->>API: GET /api/v1/auth/me
  API->>DB: Read current profile
  DB-->>API: Profile
  API-->>SPA: Authenticated profile
```

## Request assignment and resolution sequence

```mermaid
sequenceDiagram
  actor Requester
  participant SPA as React SPA
  participant API as Express API
  actor Coordinator
  actor Technician

  Requester->>SPA: Submit request
  SPA->>API: POST /api/v1/requests
  API-->>Requester: Request reference
  Coordinator->>SPA: Open assignment queue
  SPA->>API: GET /api/v1/requests
  Coordinator->>SPA: Assign technician
  SPA->>API: POST /api/v1/requests/:id/assignments
  Technician->>SPA: Accept assignment
  SPA->>API: POST /api/v1/assignments/:id/accept
  Technician->>SPA: Record work
  SPA->>API: POST /api/v1/requests/:id/work-updates
  Technician->>SPA: Submit resolution
  SPA->>API: POST /api/v1/requests/:id/resolutions
  Coordinator->>SPA: Review resolution
  SPA->>API: POST /api/v1/resolutions/:id/review
```

## Component diagram

```mermaid
flowchart TB
  subgraph SPA["React Single-Page Application"]
    APP["App / Router"]
    AUTHUI["Auth and guards"]
    WORK["Role workspaces"]
    SHARED["Shared UI components"]
    SERVICES["API service modules"]
  end

  subgraph API["Express API"]
    ROUTES["Route modules"]
    CONTROLLERS["Controllers"]
    SERVICESBE["Services"]
    DOMAIN["Domain rules"]
  end

  subgraph DATA["Data"]
    PRISMA["Prisma ORM"]
    PG[("PostgreSQL")]
  end

  APP --> AUTHUI
  APP --> WORK
  WORK --> SHARED
  SHARED --> SERVICES
  SERVICES --> ROUTES
  ROUTES --> CONTROLLERS
  CONTROLLERS --> DOMAIN
  CONTROLLERS --> SERVICESBE
  DOMAIN --> SERVICESBE
  SERVICESBE --> PRISMA
  PRISMA --> PG
```
