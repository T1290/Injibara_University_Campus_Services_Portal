# Use Cases and Core Workflow

## Use case diagram

```mermaid
flowchart LR
  STUDENT["Student / Instructor / Administrative Staff"]
  COORD["Service Desk Coordinator"]
  TECH["Service Technician"]
  SUP["Supervisor"]
  MGMT["University Management"]
  ADMIN["System Administrator"]

  STUDENT --> UC1["Submit service request"]
  STUDENT --> UC2["Search own requests"]
  STUDENT --> UC3["Respond to clarification"]
  STUDENT --> UC4["Cancel eligible request"]
  STUDENT --> UC5["Submit feedback"]

  COORD --> UC6["Review and prioritize"]
  COORD --> UC7["Assign or reassign"]
  COORD --> UC8["Review resolution"]
  COORD --> UC9["Close or reopen"]

  TECH --> UC10["Accept or decline assignment"]
  TECH --> UC11["Record work updates"]
  TECH --> UC12["Request clarification"]
  TECH --> UC13["Submit resolution"]
  TECH --> UC14["Escalate request"]

  SUP --> UC15["Monitor requests"]
  SUP --> UC16["Review resolutions"]
  SUP --> UC17["Close or reopen"]

  MGMT --> UC18["View approved reports"]
  MGMT --> UC19["View catalog information"]

  ADMIN --> UC20["Manage users and roles"]
  ADMIN --> UC21["Manage catalog and teams"]
  ADMIN --> UC22["Publish notices"]
  ADMIN --> UC23["View audit logs"]
  ADMIN --> UC24["Export reports"]
```

## Overall request workflow

```mermaid
stateDiagram-v2
  [*] --> SUBMITTED
  SUBMITTED --> UNDER_REVIEW
  SUBMITTED --> CANCELLED
  UNDER_REVIEW --> AWAITING_INFORMATION
  UNDER_REVIEW --> ASSIGNED
  UNDER_REVIEW --> REJECTED
  UNDER_REVIEW --> CANCELLED
  AWAITING_INFORMATION --> UNDER_REVIEW
  AWAITING_INFORMATION --> REOPENED
  ASSIGNED --> IN_PROGRESS
  ASSIGNED --> REASSIGNED
  ASSIGNED --> CANCELLED
  REASSIGNED --> ASSIGNED
  IN_PROGRESS --> ESCALATED
  IN_PROGRESS --> RESOLVED
  ESCALATED --> IN_PROGRESS
  ESCALATED --> RESOLVED
  RESOLVED --> CLOSED
  RESOLVED --> REOPENED
  CLOSED --> REOPENED
  REOPENED --> UNDER_REVIEW
  REJECTED --> [*]
  CANCELLED --> [*]
  CLOSED --> [*]
```
