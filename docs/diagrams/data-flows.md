# Data Flow Diagrams

## DFD Level 0

```mermaid
flowchart LR
  REQUESTERS["Requesters"]
  OPERATIONS["Operations roles"]
  MGMT["Management"]
  ADMIN["System administrator"]
  SYSTEM["INU CampServe"]
  DB[("PostgreSQL")]

  REQUESTERS -->|"Requests, clarifications, feedback"| SYSTEM
  SYSTEM -->|"Status, notices, notifications"| REQUESTERS
  OPERATIONS -->|"Assignments, work updates, resolutions"| SYSTEM
  SYSTEM -->|"Queues, records, outcomes"| OPERATIONS
  MGMT -->|"Report filters"| SYSTEM
  SYSTEM -->|"Approved operational reports"| MGMT
  ADMIN -->|"Users, roles, catalog, notices"| SYSTEM
  SYSTEM -->|"Overview, audit records, exports"| ADMIN
  SYSTEM <--> |"Persistent entities and history"| DB
```

## DFD Level 1: request processing

```mermaid
flowchart LR
  R["Requester"] --> P1["1. Submit request"]
  P1 --> P2["2. Validate catalog/location"]
  P2 --> DB1[("ServiceRequest")]
  P2 --> N1["Notification"]
  P1 --> H1[("StatusHistory")]

  C["Coordinator"] --> P3["3. Review and prioritize"]
  DB1 --> P3
  P3 --> DB1
  P3 --> H1

  C --> P4["4. Assign team/technician"]
  P4 --> DB2[("Assignment")]
  P4 --> N2["Assignment notification"]

  T["Technician"] --> P5["5. Record work"]
  DB2 --> P5
  P5 --> DB3[("WorkUpdate")]
  P5 --> DB4[("Clarification / Resolution")]
  P5 --> H1

  SUP["Coordinator / Supervisor"] --> P6["6. Review resolution"]
  DB4 --> P6
  P6 --> DB1
  P6 --> H1
  P6 --> N3["Resolution notification"]
```
