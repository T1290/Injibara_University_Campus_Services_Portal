# Activity and Deployment Diagrams

## Request submission activity

```mermaid
flowchart TD
  START(["Requester opens request form"]) --> AUTH{"Authenticated requester?"}
  AUTH -->|"No"| DENY["Redirect to login"]
  AUTH -->|"Yes"| VALIDATE["Validate title, description, category and location"]
  VALIDATE --> VALID{"Valid?"}
  VALID -->|"No"| SHOW["Show field errors"]
  SHOW --> VALIDATE
  VALID -->|"Yes"| CREATE["Create SUBMITTED request"]
  CREATE --> REF["Generate stable request reference"]
  REF --> HIST["Append submitted status history"]
  HIST --> NOTIFY["Create notifications"]
  NOTIFY --> END(["Request visible in requester queue"])
```

## Assignment activity

```mermaid
flowchart TD
  START(["Coordinator selects request"]) --> ELIGIBLE{"Status eligible for assignment?"}
  ELIGIBLE -->|"No"| STOP["Reject action"]
  ELIGIBLE -->|"Yes"| TEAM["Select active team"]
  TEAM --> TECH["Select eligible technician"]
  TECH --> ASSIGN["Create active assignment"]
  ASSIGN --> STATUS["Set request ASSIGNED"]
  STATUS --> HIST["Append assignment/status history"]
  HIST --> NOTIFY["Notify technician"]
  NOTIFY --> RESPONSE{"Technician response"}
  RESPONSE -->|"Accept"| WORK["Move work to technician queue"]
  RESPONSE -->|"Decline"| REASSIGN["Return for reassignment"]
```

## Deployment diagram

```mermaid
flowchart TD
  subgraph UserDevices["User Devices"]
    Browser["Modern web browser"]
  end

  subgraph FrontendHost["Frontend host / Vite"]
    SPA["React SPA static build"]
  end

  subgraph APIHost["Application server"]
    EXPRESS["Express REST API"]
    UPLOADS[["Local uploads directory"]]
  end

  subgraph DatabaseHost["Database server"]
    PG[("PostgreSQL")]
  end

  Browser -->|"HTTP/HTTPS static assets"| SPA
  Browser -->|"REST /api/v1 with bearer token"| EXPRESS
  EXPRESS -->|"Prisma SQL"| PG
  EXPRESS --> UPLOADS
```
