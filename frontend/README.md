# INU CampServe Frontend

The unified React single-page application for the INU CampServe campus services portal.
It is written in JavaScript/JSX.

## Stack

- React 19 + Vite
- React Router
- Axios
- Tailwind CSS 4
- React Hook Form + Zod (authentication forms)

## Structure

```text
frontend/
├── index.html
├── package.json
├── vite.config.js
├── .env.example
└── src/
    ├── assets/
    ├── components/   # shared UI, admin UI, assignment components
    ├── contexts/     # authentication context
    ├── hooks/
    ├── layouts/      # shared workspace top bar
    ├── pages/        # authentication, workspaces, admin modules
    ├── services/     # API client and endpoint modules
    ├── types/
    ├── utils/
    ├── App.jsx
    ├── main.jsx
    └── index.css
```

## Authentication contract

The login form is a single email-and-password form shared by all roles; the portal
selector is cosmetic.

- `POST /api/v1/auth/login` accepts `{ email, password }` and returns a bearer token and
  the safe user profile with assigned roles.
- `GET /api/v1/auth/me` restores the profile from the bearer token.
- `POST /api/v1/auth/logout` revokes the token.
- `POST /api/v1/auth/change-password` changes the password.
- `POST /api/v1/auth/password-reset/complete` completes an administrator-issued reset code.

A multiple-role account is shown a workspace chooser after authentication. The choice is
a frontend workspace preference only; backend authorization remains authoritative.

## Setup

1. Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` to the backend origin
   (default `http://localhost:4000`).
2. Run `npm install`.
3. Run `npm run dev` (http://localhost:5173).

Tokens are held in `sessionStorage`, because the backend returns a bearer token in JSON.
JavaScript-accessible storage remains exposed to XSS; an HttpOnly-cookie flow would
require backend support.

Password reset completion requires a one-time code issued by an administrator. The
frontend does not invent a self-service code-request endpoint.
