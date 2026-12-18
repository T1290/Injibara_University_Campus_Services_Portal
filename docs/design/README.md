# INU CampServe Design Reference Library

Prepared from the running application (source of truth). Primary green `#087A55`,
dark green `#0b533b` (values in the code: `--color-secondary-green` and the
`primary-green`/`deep-green` tokens).

## Contents
- `inventory/route-inventory.md` — every frontend route.
- `inventory/screen-inventory.md` — screens per role with planned screenshot names and states.
- `inventory/component-inventory.md` — shared components and design tokens.
- `figma-recreation-spec.md` — Figma page structure, frames and prototype flows.
- `automation/README.md` + `automation/capture-screenshots.mjs` — repeated capture procedure.
- `screenshots/<area>/` — target folders for the captured images.

## Screenshot status
Screens were captured and reviewed during this session with the in-app browser
(login, forgot password, admin dashboard, users, service requests, password
recovery, audit logs, admin profile and settings). The capture tool in this
environment does not expose a file path, so the images could not be copied into
`screenshots/`. Run `automation/capture-screenshots.mjs` (Playwright) to populate
the folders locally.
