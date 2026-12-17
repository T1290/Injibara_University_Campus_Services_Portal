# Database Architecture

The database is PostgreSQL and is accessed exclusively through the generated Prisma client. Mutable workflow entities use explicit status and append-oriented history models where appropriate.

```mermaid
erDiagram
  USER ||--o{ USER_ROLE : has
  ROLE ||--o{ USER_ROLE : assigns
  USER ||--o{ SERVICE_REQUEST : submits
  USER ||--o{ SERVICE_TEAM_MEMBERSHIP : belongs_to
  SERVICE_TEAM ||--o{ SERVICE_TEAM_MEMBERSHIP : contains
  SERVICE_CATEGORY ||--o{ SERVICE_TEAM : groups
  SERVICE_CATEGORY ||--o{ SERVICE : offers
  SERVICE ||--o{ SERVICE_REQUEST : specifies
  SERVICE_CATEGORY ||--o{ SERVICE_REQUEST : classifies
  CAMPUS_LOCATION ||--o{ SERVICE_REQUEST : locates
  SERVICE_REQUEST ||--o{ ASSIGNMENT : receives
  SERVICE_TEAM ||--o{ ASSIGNMENT : owns
  USER ||--o{ ASSIGNMENT : technician
  SERVICE_REQUEST ||--o{ WORK_UPDATE : has
  SERVICE_REQUEST ||--o{ CLARIFICATION : has
  SERVICE_REQUEST ||--o{ RESOLUTION : has
  SERVICE_REQUEST ||--o{ STATUS_HISTORY : tracks
  SERVICE_REQUEST ||--o{ ATTACHMENT : contains
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ AUDIT_LOG : acts_or_is_targeted
  USER ||--o{ PASSWORD_RESET_CODE : receives_or_issues
  USER ||--o{ SERVICE_NOTICE : creates_or_publishes
  SERVICE_REQUEST ||--o{ FEEDBACK : receives

  USER {
    uuid id PK
    string email UK
    string fullName
    enum status
  }
  ROLE {
    uuid id PK
    string code UK
  }
  USER_ROLE {
    uuid id PK
    uuid userId FK
    uuid roleId FK
  }
  SERVICE_CATEGORY {
    uuid id PK
    string code UK
    string name
  }
  CAMPUS_LOCATION {
    uuid id PK
    string name UK
  }
  SERVICE_TEAM {
    uuid id PK
    string name UK
  }
  SERVICE {
    uuid id PK
    uuid categoryId FK
    string name
    boolean isActive
  }
  SERVICE_REQUEST {
    uuid id PK
    string referenceNumber UK
    enum status
    enum priority
  }
  ASSIGNMENT {
    uuid id PK
    enum status
  }
  WORK_UPDATE {
    uuid id PK
  }
  CLARIFICATION {
    uuid id PK
  }
  RESOLUTION {
    uuid id PK
  }
  STATUS_HISTORY {
    uuid id PK
  }
  ATTACHMENT {
    uuid id PK
  }
  NOTIFICATION {
    uuid id PK
  }
  AUDIT_LOG {
    uuid id PK
  }
  PASSWORD_RESET_CODE {
    uuid id PK
  }
  SERVICE_NOTICE {
    uuid id PK
  }
  FEEDBACK {
    uuid id PK
  }
```
