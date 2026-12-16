# INU CampServe System Architecture

The system uses a React single-page application, an Express REST API, PostgreSQL through Prisma, and cookie/bearer authentication. PostgreSQL is the source of truth for users, roles, requests, assignments, work updates, notifications, notices, audit records, and reporting.

```mermaid
flowchart LR
  subgraph Client["Browser / VS Code Client"]
    U["Students, Instructors, Administrative Staff"]
    O["Coordinator, Technician, Supervisor"]
    M["University Management"]
    A["System Administrator"]
    F["React 19 SPA"]
  end

  subgraph Backend["Express REST API"]
    AUTH["Authentication and self-profile"]
    CAT["Catalog"]
    REQ["Request management"]
    ASN["Assignments"]
    WORK["Work, clarifications, resolutions"]
    ADM["Administration"]
    NOT["Notifications and notices"]
    REP["Reports"]
  end

  DB[("PostgreSQL")]
  PR["Prisma ORM"]
  FS[["Uploaded files"]]

  U --> F
  O --> F
  M --> F
  A --> F
  F -->|"HTTPS /api/v1"| AUTH
  F --> CAT
  F --> REQ
  F --> ASN
  F --> WORK
  F --> ADM
  F --> NOT
  F --> REP

  AUTH --> PR
  CAT --> PR
  REQ --> PR
  ASN --> PR
  WORK --> PR
  ADM --> PR
  NOT --> PR
  REP --> PR
  PR --> DB
  WORK --> FS
```

## Component responsibilities

- **Frontend:** role routing, protected pages, data entry, role-specific workspaces, and API calls.
- **Backend:** authentication, permission enforcement, request lifecycle, assignment and work rules, notifications, catalog, administration, and reports.
- **Prisma/PostgreSQL:** relational persistence and migrations.
- **Uploaded files:** request and work attachments stored by the backend upload mechanism.
