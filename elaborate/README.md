# eLABorate

**Laboratory Equipment Monitoring and Issue Reporting System**

DCIT 26: Application Development and Emerging Technologies — Final Project
Cavite State University, Don Severino delas Alas Campus · BSIT 3-4

Proposal title: _Lab Equipment Tracker: A Web-Based Computer Laboratory Equipment Monitoring and Issue Reporting System_

**Team:** Bartolome, Ron Rashley P. · Garcia, Diana Jan G. · Macaranas, Hanna Kim M. · Villarosa, Novel Rose C.

---

eLABorate keeps track of every computer, air conditioner, fan and projector in the 24 computer laboratories
of the building, and gives students and staff one place to report a faulty unit, follow the repair, and see the
condition of a whole room at a glance.

- **Lab Map** — a top-down floor plan of each laboratory. Click a PC or a fixture to see what is recorded there,
  report a problem, or start an inspection.
- **Equipment** — searchable, filterable inventory with status history, QR labels and CSV export.
- **Reports** — reference-numbered issue reports with a photo, a technician workflow and a full audit trail.
- **Dashboard** — live counts, status distribution, reports over time and the maintenance/inspection summary.

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [How the app is put together](#how-the-app-is-put-together)
4. [Project structure](#project-structure)
5. [Getting started](#getting-started)
6. [Environment variables](#environment-variables)
7. [Scripts](#scripts)
8. [How the domain works](#how-the-domain-works)
9. [REST API](#rest-api)
10. [Permissions](#permissions)
11. [Testing](#testing)
12. [Troubleshooting](#troubleshooting)
13. [Known limitations](#known-limitations)
14. [Documentation](#documentation)

## Features

**Rooms and workstations**

- 4 floors × 6 laboratories (`CCL101` … `CCL406`; `CCL` + floor + two-digit room number).
- Every room has PC 1 to PC 35 (5 rows × 7) plus 2 air conditioners on the left wall, a projector and 4 electric fans.
- Asset tags are unique per room (`CCL102-PC01`, `CCL102-AC02`, `CCL102-FAN03`) while visible names repeat (`PC 1`),
  so search understands both `PC 1` and `CCL102-PC01`.
- The selected floor/room is shared by the Lab Map, Equipment, Reports and the Admin equipment list, and remembered
  between visits; an "All rooms" option is available where a whole-building view makes sense. The dashboard stays
  system-wide.

**Lab Map**

- Landscape SVG floor plan drawn from the room layout: long tables down the left and right walls, the pair of tables
  in the middle, the back table, instructor desk, doors and the fixtures placed under Admin > Rooms.
- Each workstation shows the worst status of the equipment recorded there, with colour **and** an icon and text,
  so it does not depend on colour alone.
- Selecting a PC or fixture opens its equipment, active issues and actions (details, report, inspect, add/edit).
- "Highlight workstations that need attention" dims everything that is working.

**Equipment**

- 13 categories, 5 statuses, brand/model/serial number, row and seat, remarks and last inspection/report dates.
- Detail page with information, open and previous reports, maintenance history, inspection history, "Report an issue",
  status change, retire and a QR label (download PNG or print) that opens the same page.
- Retire keeps all history; permanent delete is refused once any report, maintenance or inspection record exists.
- Adding or editing equipment is admin-only and validated against the room layout: a Desktop PC must sit at PC 1–35 and
  cannot share a PC with another active desktop, while air conditioners, fans and projectors stay off the PC rows.

**Reports**

- Reference numbers (`REP-00001`), issue category, category-specific symptom, urgency, description and an optional
  photo (up to 5 MB, images only).
- One report dialog for the whole app: it opens over the current page instead of navigating away, keeps the entered
  values if the request fails, and blocks double submission.
- Workflow: Open → Assigned → In Progress → Resolved → Closed, with assignment, progress notes, repair actions and
  resolution notes (10+ characters) — every step appended to the report's history.
- Filters: reference/equipment search, status or "unresolved only", urgency, equipment category, date range,
  "my assigned tasks only" for technicians. Filters live in the URL, so they survive reloads and back navigation.

**Inspections and maintenance**

- Per-category checklists (Pass / Fail / Not Applicable per item), overall result, remarks and an optional report
  created from the failed items.
- A failed inspection marks a working unit "Needs Attention"; a pass never changes status by itself.
- Every status change and repair action is recorded as a maintenance entry with the technician and timestamp.

**Dashboard**

- Four live figures to act on: total equipment, open reports, high-urgency reports and units awaiting inspection.
- Equipment status distribution, where every status row links to that filtered list, and a reports-over-time chart
  (Today / Week / Month / Year).
- The five most urgent unresolved reports (reference, equipment, room, issue, urgency and workflow state), each opening
  that report, next to the laboratories carrying the most items needing attention — each room opens on the Lab Map with
  that room selected, and the remaining rooms are summarised in one line.
- Inspection and maintenance activity for the last 30 days.

**Accounts and interface**

- Login gate: nothing is fetched or shown before sign-in. Students can self-register; technician and administrator
  accounts are created by an administrator.
- JWT sessions (7 days) with role-based access on the server, not just hidden buttons in the UI.
- Light and dark themes (remembered per browser), full-width responsive layout, tables that stack on phones and the
  primary navigation as a bottom tab bar on phones, keyboard and screen-reader support (skip link, focus management, focus trap and Escape in dialogs, live regions),
  and a reduced-motion path that disables every animation.

## Tech stack

| Layer          | Technology                                                       |
| -------------- | ---------------------------------------------------------------- |
| Frontend       | React 18, React Router 6, Vite 5                                 |
| Backend        | Node.js, Express 4                                               |
| Database       | MongoDB with Mongoose 8                                          |
| Auth           | JSON Web Tokens + bcryptjs                                       |
| Uploads        | Multer (report photos, stored in `server/uploads`)               |
| Extras         | `qrcode` for equipment labels, custom SVG icons and logo          |

No UI framework and no chart library: the styling is hand-written CSS with design tokens, and the charts are plain SVG.

## How the app is put together

```
Browser ── React SPA (Vite) ──/api──▶ Express ──Mongoose──▶ MongoDB
                │                        │
                └──/uploads──────────────┴── report photos on disk
```

- One Express app serves everything under `/api`. Route files stay thin; filtering, paging and the report workflow
  live in `server/services/`, and validation that depends on the room layout lives in `services/rooms.js`.
- `POST /api/auth/*` and `GET /api/health` are public. Everything else is mounted behind `middleware/auth.js`, which
  verifies the bearer token, loads the user and enforces the roles passed to `auth([...])`.
- In development Vite serves the SPA on `:5173` and proxies `/api` and `/uploads` to the API on `:5100`
  (see `client/vite.config.js`). In production, build the client and serve `client/dist` behind the same origin,
  or point the client at the API with `VITE_API_URL`.
- The client keeps no global store: `ui.jsx` provides a fetch hook (`useApi`) plus a refresh counter, and
  `room.jsx` / `report.jsx` hold the selected room and the shared report dialog.

## Project structure

```
elaborate/
├── client/                      front-end — React 18 + Vite (one folder per page)
│   ├── public/logo.svg
│   ├── index.html
│   ├── vite.config.js           dev server :5173, proxies /api and /uploads → :5100
│   └── src/
│       ├── pages/               Home (Dashboard) · LabMap · Equipment · EquipmentDetail ·
│       │                        Reports · Admin · Login — each .jsx, with its own .css where
│       │                        the page has styles of its own
│       ├── components/          FloorPlan · TrendChart · PcModal · InspectModal ·
│       │                        EquipmentFormModal · RoomFormModal · ReportDetailModal
│       ├── styles/              base.css (tokens) · shell.css (top bar, <main>) ·
│       │                        components.css (cards, buttons, tables, modal)
│       ├── api.js               fetch wrapper, formatters, category/status/symptom lists
│       ├── auth.jsx             auth context + isStaff
│       ├── ui.jsx               useApi, State, Pager, Modal, Confirm, toasts, Field
│       ├── room.jsx             selected floor/room, RoomSelector, ScopeNote
│       ├── report.jsx           the single report dialog
│       ├── planGeometry.js      floor-plan coordinates, PC slots, fixture placement
│       ├── icons.jsx  Logo.jsx  ExportButton.jsx
│       ├── App.jsx              routes, shell, theme, scroll/focus on navigation
│       └── main.jsx             entry point (imports the three shared stylesheets)
├── server/                      back-end — Express 4 + Mongoose 8
│   ├── server.js                entry point; mounts every route under /api
│   ├── config/constants.js      categories, statuses, checklists, room/PC naming, fixtures
│   ├── models/                  User · Equipment · Report · Maintenance · Inspection · Layout · Counter
│   ├── routes/                  auth · users · equipment · reports · inspections · dashboard · layout · export
│   ├── services/                queries.js (filters, paging, scope) · reports.js (workflow) ·
│   │                            rooms.js (validation, provisioning)
│   ├── middleware/              auth.js (JWT + roles)
│   ├── test/                    rooms.logic.test.js — node:test, stubbed Mongoose
│   ├── initRooms.js             safe, idempotent room/PC/fixture provisioning
│   ├── migrateRooms.js          dry-run-or-apply field migration
│   ├── seed.js                  destructive demo data (requires --yes)
│   ├── uploads/                 report photos (git-ignored, kept via .gitkeep)
│   └── .env.example
├── docs/                        IMPROVEMENTS · ROOMS_AND_MIGRATION · WEEKLY_REPORT
├── package.json                 root scripts (dev, install:all, test, init:rooms, …)
└── README.md
```

There is no `database/` folder: the data lives in MongoDB (local or Atlas) and its schema is defined in
`server/models/`. Room, PC and fixture records are created by `initRooms.js` / `seed.js`, not by SQL files.

## Getting started

**Requirements:** Node.js 18 or newer, and MongoDB 6+ running locally (or a MongoDB Atlas connection string).

```bash
# 1. install the root, server and client dependencies
npm run install:all

# 2. configure the API (copy the example and edit if needed)
cp server/.env.example server/.env

# 3. create the 24 rooms, their PCs and fixtures — safe to run repeatedly
npm run init:rooms

# 4. start the API and the web app together
npm run dev
```

Then open **http://localhost:5173**. The API runs on the port set in `server/.env` (`5100`), which is the port the
Vite dev server proxies `/api` to.

### Preparing the database

Choose one of these; none of them runs automatically on startup.

| Command                 | What it does                                                                                                                                     | Destroys data? |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| `npm run init:rooms`    | Adds any missing rooms (CCL101–CCL406), PC 1–35 per room and the default fixtures. Uses `$setOnInsert`, so existing records are never changed.     | No             |
| `npm run migrate:rooms` | For databases created before the room structure: dry run showing which records would gain `floor` / `workstation` fields. `-- --apply` writes them. | No             |
| `npm run seed -- --yes` | Demo database: **deletes every collection**, then creates users, 24 rooms with equipment, sample reports and inspections. Refuses without `--yes`. | **Yes**        |

Add `-- --with-equipment` to `init:rooms` to also pre-create PC 1–35 and the default shared equipment
(by default the PCs start empty so equipment can be entered by hand or imported per room).
See [`docs/ROOMS_AND_MIGRATION.md`](docs/ROOMS_AND_MIGRATION.md) for the full migration story and a manual test checklist.

### Demo accounts

After `npm run seed -- --yes`. Password for all four: `password123`.

| Role          | Email                                     | Can do                                                                              |
| ------------- | ----------------------------------------- | ----------------------------------------------------------------------------------- |
| Student       | student@elaborate.test                    | View equipment and reports, submit reports, open equipment details                   |
| Technician    | tech@elaborate.test, tech2@elaborate.test | Everything above + update report status and notes, accept tasks, run inspections     |
| Administrator | admin@elaborate.test                      | Everything above + equipment and room management, staff accounts, CSV export         |

New students can register from the Login page. Technician and administrator accounts are created by an
administrator under **Admin → Technicians**.

### Production build

```bash
npm run build --prefix client     # writes client/dist
npm start --prefix server         # express API only; serve client/dist from any static host
```

Serve `client/dist` under the same origin as the API (or set `VITE_API_URL` before building) so the browser can
reach `/api` and `/uploads`.

## Environment variables

`server/.env` (see `server/.env.example`):

| Variable     | Default                                   | Purpose                                                              |
| ------------ | ----------------------------------------- | -------------------------------------------------------------------- |
| `PORT`       | `5100` in `.env.example`, `5000` fallback | API port. Keep it in step with the Vite proxy in `client/vite.config.js`. |
| `MONGO_URI`  | `mongodb://127.0.0.1:27017/elaborate`     | MongoDB connection string (local or Atlas).                          |
| `JWT_SECRET` | `change-this-secret`                      | Signing key for session tokens. **Set a long random value in production.** |

Client build-time variables (optional, `client/.env`):

| Variable       | Default | Purpose                                                             |
| -------------- | ------- | ------------------------------------------------------------------- |
| `VITE_API_URL` | `/api`  | Absolute API origin, only needed when the API is on another host.   |

`server/.env` is git-ignored; never commit real secrets.

## Scripts

Root:

| Command            | Description                                                     |
| ------------------ | --------------------------------------------------------------- |
| `npm run dev`      | API (`node --watch`) and Vite dev server together               |
| `npm run install:all` | Installs dependencies for the root, server and client        |
| `npm test`         | Runs the server logic tests                                     |
| `npm run init:rooms`   | Creates missing rooms, PCs and fixtures (safe)              |
| `npm run migrate:rooms` | Reports/repairs missing fields on legacy records           |
| `npm run seed -- --yes` | Destructive demo reset                                     |

Server (`--prefix server`): `start`, `dev`, `init:rooms`, `migrate:rooms`, `seed`.
Client (`--prefix client`): `dev`, `build`, `preview`.

## How the domain works

### Rooms and asset tags

- Room codes follow `CCL` + floor digit + two-digit room number. `parseRoom()` derives the floor, so a room's floor
  is never stored by hand for CCL rooms.
- Asset tags are unique and uppercase: `CCL102-PC01` … `CCL102-PC35`, `CCL102-PRJ01`, `CCL102-AC01`, `CCL102-AC02`,
  `CCL102-FAN01` … `CCL102-FAN04`.
- A partial unique index allows only one active Desktop PC per `(room, workstation)`, so provisioning can never
  create a duplicate PC. Legacy rooms keep their old names and tags and appear under "Other rooms".

### Equipment status is derived, not typed

`services/reports.js: syncStatus()` recalculates a unit's status from all of its unresolved reports every time a
report is created, updated, resolved or closed:

| Situation                                                                | Status          |
| ------------------------------------------------------------------------ | --------------- |
| No unresolved reports, latest inspection failed without a linked report   | Needs Attention |
| No unresolved reports                                                     | Working         |
| Any unresolved report In Progress                                         | Under Repair    |
| Any unresolved report with High urgency, or Broken / Needs Replacement / Missing | Broken    |
| Any other unresolved report                                               | Needs Attention |

Retired equipment (and units marked `Replaced`) is never touched. Setting a unit to "Working" by hand is refused
while unresolved reports exist — the reports have to be resolved first.

### Report workflow rules

- Any signed-in user can raise a report; students can open every report but only see their own active issues on the
  floor plan.
- Technicians may only assign a report to themselves; administrators may assign any technician.
- Moving to Assigned or In Progress without an assignee self-assigns a technician; an administrator is asked to assign first.
- Resolving or closing requires resolution notes of at least 10 characters; a report must be Resolved before it can
  be Closed. Resolving writes a maintenance record.
- Every transition is appended to the report's history with the author and timestamp; history is never rewritten.

### Inspections

- The checklist for a category is fixed in `config/constants.js`; the request must send exactly those items, each
  Pass, Fail or Not Applicable.
- A failed item sets a working unit to "Needs Attention"; a pass never changes status.
- Failures can create a linked report in the same request, using the failed items as the description.

## REST API

All routes are under `/api` and require `Authorization: Bearer <token>` unless marked public.
Lists return `{ data, total, page, pages, limit }`; `equipment`, `reports`, `dashboard` and `export` accept
`?room=CCL102` or `?floor=1` (a room wins over a floor).

| Method | Path                                | Who        | Purpose                                                    |
| ------ | ----------------------------------- | ---------- | ---------------------------------------------------------- |
| GET    | `/health`                           | public     | Liveness check used by the header status dot               |
| POST   | `/auth/register`                    | public     | Student self-registration                                  |
| POST   | `/auth/login`                       | public     | Returns `{ token, user }`                                  |
| GET    | `/auth/me`                          | any        | Current user                                               |
| GET    | `/equipment`                        | any        | Paged list: `search`, `type`, `status`, `inspection`, `archived`, `sort`, `page`, `limit` |
| GET    | `/equipment/all`                    | any        | Lightweight list for dropdowns (`?room` / `?floor`, max 2000) |
| GET    | `/equipment/:id`                    | any        | One record                                                 |
| GET    | `/equipment/:id/details`            | any        | Record + reports; staff also get maintenance and inspections |
| POST   | `/equipment`                        | admin      | Create                                                     |
| PUT    | `/equipment/:id`                    | admin      | Update (room/workstation validated against the layout)      |
| POST   | `/equipment/:id/retire`             | admin      | Retire, optionally mark Replaced                           |
| DELETE | `/equipment/:id`                    | admin      | Only when no history exists                                |
| GET    | `/reports`                          | any        | Paged list: `q`, `status`, `active`, `urgency`, `category`, `from`, `to`, `mine`, `technician`, `equipmentId` |
| POST   | `/reports`                          | any        | Create (multipart; `photo` optional)                       |
| PATCH  | `/reports/:id`                      | staff      | Assign, change status, add action/notes, set resolution notes |
| GET    | `/inspections`                      | staff      | Paged list (`?equipmentId`)                                |
| GET    | `/inspections/checklist/:type`       | staff      | Checklist for a category                                   |
| POST   | `/inspections`                      | staff      | Record an inspection, optionally creating a report         |
| GET    | `/dashboard/summary`                | any        | Counts, status distribution, maintenance/inspection summary |
| GET    | `/dashboard/trend?range=`           | any        | `today` \| `week` \| `month` \| `year` buckets              |
| GET    | `/layout`                           | any        | Room layouts (`?floor`)                                    |
| GET    | `/layout/rooms/summary`             | any        | Per-room counts used by the room selector                  |
| GET    | `/layout/:room/map`                 | any        | Everything the floor plan needs for one room               |
| PUT    | `/layout`                           | admin      | Create or update a room configuration                      |
| POST   | `/layout/:room/provision`           | admin      | Idempotently create PCs and fixtures for a room            |
| GET    | `/users/technicians`                | staff      | Technician list for assignment                             |
| GET    | `/users/staff`                      | admin      | All staff accounts                                         |
| POST   | `/users`                            | admin      | Create a technician account (cannot create administrators) |
| GET    | `/export/:type`                     | admin      | CSV of `equipment` \| `reports` \| `maintenance` \| `inspections` |

## Permissions

| Action                                            | Student | Technician | Admin |
| ------------------------------------------------- | :-----: | :--------: | :---: |
| View dashboard, equipment, reports                |    ✓    |     ✓      |   ✓   |
| Submit a report / change equipment status via report |  ✓   |     ✓      |   ✓   |
| Active issues on the Lab Map                      | own only |    all     |  all  |
| Update report status, notes, resolution           |    —    |     ✓      |   ✓   |
| Assign a technician                               |    —    |  self only |  any  |
| Record inspections                                |    —    |     ✓      |   ✓   |
| Add / edit / retire equipment                     |    —    |     —      |   ✓   |
| Manage rooms and provisioning                     |    —    |     —      |   ✓   |
| Create technician accounts, list staff            |    —    |     —      |   ✓   |
| CSV export                                        |    —    |     —      |   ✓   |

## Testing

```bash
npm test        # node --test server/test/**/*.test.js
```

Ten logic tests covering room naming, 840 uniquely tagged PCs, idempotent provisioning keys, two air conditioners
per room, fan tags, workstation validation and query building. Mongoose is stubbed, so **no database is needed and
no real database behaviour is exercised**.

Not covered by automation: API responses against a live database, file uploads, CSV exports, the inspection
checklists in the browser, layout, themes and accessibility. `docs/ROOMS_AND_MIGRATION.md` has the manual checklist
used for those.

## Troubleshooting

| Symptom | Cause and fix |
| ------- | ------------- |
| `MongoDB connection failed` and the process exits | MongoDB is not running, or `MONGO_URI` is wrong. Start `mongod` or use an Atlas URI. |
| The app loads but every request fails with 404/502 | The API is not on the port Vite proxies to. Align `PORT` in `server/.env` with the proxy in `client/vite.config.js`. |
| `EADDRINUSE` on start | Another process owns the API or Vite port. Stop it, or change `PORT` (and the proxy) or Vite's `server.port`. |
| Logged out immediately after a restart | `JWT_SECRET` changed, so existing tokens no longer verify. Log in again. |
| "Room does not exist" when adding equipment | Run `npm run init:rooms`, or create the room under Admin → Rooms first. |
| Old rooms such as "Computer Lab 1" in the picker | Data from before the CCL structure. Run `npm run migrate:rooms -- --apply`; the rooms stay under "Other rooms" but are not offered on the Lab Map. |
| Report photo missing after upload | `server/uploads` must be writable; the server recreates the folder on start, but old files are not in git. |
| Duplicate-key error when saving equipment | Only one active Desktop PC per (room, workstation) is allowed. Retire or move the existing one. |

**Before deploying:** set a strong `JWT_SECRET`, restrict CORS in `server.js` to your site's origin, run the API
behind HTTPS, and add rate limiting to `/api/auth/*` (none of these are configured yet).

## Known limitations

- No automated end-to-end or API tests; the suite is logic-only.
- Both air conditioners and the fans share one equipment record per tag, but there is no per-room import spreadsheet;
  bulk entry is `initRooms.js` or the seed script.
- The floor plan is a fixed landscape layout (5 × 7 rows, fixtures on the walls). `Layout.positions` can move a
  workstation on the grid, but there is no drag-and-drop editor.
- Monitors, keyboards and mice are not created automatically; they are added per workstation under Admin → Equipment.
- Instructor desk and projector screen are drawn as furniture, not tracked equipment.
- No notifications (email/SMS), no history diffing beyond the appended report history, no multi-building support.
- Deployment (e.g. Render + MongoDB Atlas + a static host for `client/dist`) is not set up in this repository.

## Documentation

| File                                                         | Contents                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| [`docs/ROOMS_AND_MIGRATION.md`](docs/ROOMS_AND_MIGRATION.md) | Room/workstation data model, asset-tag scheme, migration and provisioning commands, manual test checklist |
| [`docs/IMPROVEMENTS.md`](docs/IMPROVEMENTS.md)               | Review notes for the earlier revision of the system (historical; current behaviour is described in this README) |
| [`docs/WEEKLY_REPORT.md`](docs/WEEKLY_REPORT.md)             | Weekly progress report and test log used for the course                  |

---

Academic project for DCIT 26. No open-source license has been chosen; the code is published for coursework and
demonstration.
