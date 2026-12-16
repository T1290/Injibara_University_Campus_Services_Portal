# Frontend Architecture

```mermaid
flowchart TD
  ENTRY["main.jsx"] --> ROUTER["App.jsx / React Router"]
  ROUTER --> AUTH["AuthProvider"]
  AUTH --> GUARDS["ProtectedRoute / RoleProtectedRoute"]
  GUARDS --> ROLE["Role workspace dispatcher"]

  ROLE --> REQUESTER["Student / Instructor / Admin Staff"]
  ROLE --> COORD["Coordinator"]
  ROLE --> TECH["Technician"]
  ROLE --> SUP["Supervisor"]
  ROLE --> MGMT["Management"]
  ROLE --> ADMIN["System Administrator"]

  REQUESTER --> STUDENT["StudentWorkspace"]
  COORD --> COORDPAGE["CoordinatorWorkspace"]
  TECH --> TECHPAGE["TechnicianWorkspace"]
  SUP --> SUPPAGE["SupervisorWorkspace"]
  MGMT --> MGMTPAGE["ManagementWorkspace"]
  ADMIN --> ADMINLAYOUT["AdminLayout"]

  STUDENT --> UIC["Shared UI components"]
  COORDPAGE --> UIC
  TECHPAGE --> UIC
  SUPPAGE --> UIC
  MGMTPAGE --> UIC
  ADMINLAYOUT --> UIC

  UIC --> API["Axios API services"]
  API --> BACKEND["/api/v1 REST endpoints"]
```

## Navigation and state

- Authentication and the selected workspace role are held in `AuthContext`.
- Backend roles are authoritative; selected roles only control workspace presentation.
- API services isolate Axios calls and response handling.
- Shared UI components provide status badges, cards, modals, alerts, pagination, tables, notifications, notices, and forms.
