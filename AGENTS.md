# INU CampServe

Campus Services Request Management System for Injibara University.

## Project Structure

- `frontend/` - React + Vite + Tailwind CSS single-page application (JavaScript/JSX)
- `backend/` - Express + TypeScript + Prisma + PostgreSQL REST API
- `guidelines/` - Project guidelines and documentation

## Development

- Frontend: `cd frontend` then `npm run dev` (Vite, default port 5173)
- Backend: `cd backend` then `npm run dev` (API on port 4000)
- Database: PostgreSQL. Configure `backend/.env` from `backend/.env.example`; never commit it.

## Key Files

- `frontend/src/main.jsx` - Frontend entry point
- `frontend/vite.config.js` - Vite configuration
- `backend/src/server.ts` - API entry point
- `backend/prisma/schema.prisma` - Database schema
- `.mise.toml` - Shared toolchain versions

## Project Guidelines

Read and always follow the instructions in the
[project guidelines](guidelines/Guidelines.md) unless the user requests otherwise.
