git add README.md
<<<<<<< HEAD
# INU CampServe

Campus Services Request Management System for **Injibara University** - College of
Engineering and Technology, Department of Software Engineering (Group 6).

The system lets students and university staff submit campus service requests and track
their progress, while coordinators, technicians, supervisors, management and system
administrators work through role-based workflows.

## Repository layout

```text
Injibara_University_Campus_Services_Portal/
├── backend/      Express + TypeScript + Prisma + PostgreSQL REST API
├── frontend/     React + Vite + Tailwind CSS single-page application (JavaScript/JSX)
├── guidelines/   Project guidelines
├── AGENTS.md     Instructions for AI coding agents
├── CLAUDE.md     Points to AGENTS.md
└── .mise.toml    Shared Node.js / pnpm toolchain versions
```

There is exactly one active frontend (`frontend/`) and one active backend (`backend/`).

## Getting started

### Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env    # then set DATABASE_URL and JWT_ACCESS_SECRET
npm run prisma:generate
npm run prisma:migrate:dev -- --name init
npm run prisma:seed
npm run dev                   # http://localhost:4000
```

### Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env    # VITE_API_BASE_URL=http://localhost:4000
npm run dev                   # http://localhost:5173
```

The frontend calls the API at `VITE_API_BASE_URL` + `/api/v1`.

Development demo accounts for every role are created by the backend seed; see
`backend/README.md`. They are never provisioned when `NODE_ENV=production`.

## Verification

```powershell
cd frontend
npm run lint
npm run build

cd ..\backend
npm run typecheck
npm test
```

Backend integration tests require `TEST_DATABASE_URL` pointing to a dedicated test
database (see `backend/README.md`).

## Security notes

- Never commit `.env` files or credentials.
- Passwords and password-reset codes are stored only as bcrypt hashes.
- Backend authorization is authoritative; frontend role routing is a usability layer.

## Documentation

The SRS, UML design and requirements documents are kept outside this repository in the
parent `INU CampServe` project folder. Backend API and migration notes are in
`backend/docs/`.
=======
# Injibara_University_Campus_Services_Portal
INU CampServe - University Campus Services Management System
>>>>>>> 4d4d015dc696e3189f7ec1c2cf58271eaf089522
