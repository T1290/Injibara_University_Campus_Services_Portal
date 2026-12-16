# Extended Workflow Documentation

## Activity: technician work and resolution

```mermaid
flowchart TD
  START(["Technician opens assignment"]) --> RESP{"Assignment awaiting response?"}
  RESP -->|"Yes"| DECISION{"Accept or decline?"}
  DECISION -->|"Decline"| CANCEL["Cancel assignment / return to coordinator"]
  DECISION -->|"Accept"| ACCEPT["Record acceptedAt"]
  RESP -->|"Already accepted"| ACCEPT
  ACCEPT --> WORK["Record work update"]
  WORK --> CLARIFY{"Information needed?"}
  CLARIFY -->|"Yes"| QUESTION["Request clarification"]
  QUESTION --> WAIT["AWAITING_INFORMATION"]
  CLARIFY -->|"No"| RESOLVE["Submit resolution"]
  RESOLVE --> REVIEW["Coordinator or supervisor reviews"]
  REVIEW --> APPROVED{"Approved?"}
  APPROVED -->|"Yes"| RESOLVED["Resolve request"]
  APPROVED -->|"No"| REWORK["Return resolution for rework"]
```

## Sequence: notification delivery

```mermaid
sequenceDiagram
  participant Domain as Lifecycle service
  participant Notification as Notification service
  participant DB as PostgreSQL
  participant User as User browser

  Domain->>DB: Persist lifecycle event
  Domain->>Notification: Create event notification
  Notification->>DB: Insert Notification record
  User->>Notification: GET /api/v1/notifications
  Notification->>DB: Read own notifications
  DB-->>Notification: Paginated notifications
  Notification-->>User: Notification list and unread count
  User->>Notification: PATCH mark-read
  Notification->>DB: Update read state
```
