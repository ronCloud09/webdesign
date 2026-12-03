# eLABorate – Laboratory Equipment Monitoring System
**DCIT 26: Application Development and Emerging Technologies – Final Project**
Cavite State University – Don Severino delas Alas Campus · BSIT 3-4

Proposal title: *Lab Equipment Tracker: A Web-Based Computer Laboratory Equipment Monitoring and Issue Reporting System*

**Team:** Bartolome, Ron Rashley P. · Garcia, Diana Jan G. · Macaranas, Hanna Kim M. · Villarosa, Novel Rose C.

## Tech stack (MERN)
| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, Vite |
| Backend | Node.js, Express 4 |
| Database | MongoDB with Mongoose 8 |
| Auth / Uploads | JWT + bcryptjs, Multer (image attachments) |

## Getting started
Requirements: Node.js 18+ and MongoDB running locally (or a MongoDB Atlas URI).

```bash
npm run install:all                 # installs root, server and client dependencies
# edit server/.env if your MongoDB URI differs (defaults to mongodb://127.0.0.1:27017/elaborate)
npm run init:rooms                  # SAFE: creates the 24 rooms and 840 PCs + shared equipment; never deletes anything
npm run dev                         # API on :5000, web app on http://localhost:5173
```

Choose ONE way to prepare the database:

| Command | What it does | Destructive? |
|---|---|---|
| `npm run init:rooms` | Adds any missing rooms (CCL101-CCL406), PC 1-35 per room and shared equipment. Safe to run repeatedly; existing records are never changed. | No |
| `npm run migrate:rooms` | Dry run showing how records created before the room structure would be updated. Add `-- --apply` to write. Only adds missing fields. | No |
| `npm run seed -- --yes` | Demo database: **deletes every collection**, then creates users, the 24 rooms, sample reports and inspections. Refuses to run without `--yes`. | **Yes** |

Normal startup (`npm run dev` / `npm start`) never seeds, initializes or resets anything. See `docs/ROOMS_AND_MIGRATION.md`.

### Demo accounts (after `npm run seed -- --yes`, password: `password123`)
| Role | Email | Can do |
|---|---|---|
| Student | student@elaborate.test | View equipment, submit reports, see own reports |
| Technician | tech@elaborate.test, tech2@elaborate.test | Everything above + see all reports, update status/resolution notes, inspections |
| Administrator | admin@elaborate.test | Everything above + equipment CRUD, rooms, CSV export |

New students can self-register on the Login page. Technician and admin accounts are created through the seed script only.

## Features
* **Rooms:** 4 floors x 6 laboratories (CCL101-CCL406; `CCL` + floor + two-digit room). Pick a floor and room once; the choice is shared by Lab Map, Equipment, Reports and the dashboard, with an "All rooms" option where useful.
* **Workstations:** every room has PC 1 to PC 35 (5 rows x 7). Visible names repeat in every room; each record has a unique asset tag such as `CCL102-PC01`. Search understands both `PC 1` and the tag. 24 x 35 = 840 PCs.
* **Lab Map:** top-down 2D floor plan (instructor desk, projector screen, 5 x 7 desks with aisles, entrance, labelled shared-equipment area). Status uses colour plus an icon and text. Selecting a PC shows its details, active issues, and actions (details, report, inspect).
* **Modals:** reporting, add/edit equipment, room configuration, inspections, report details/actions and confirmations all use one accessible modal (dimmed and blurred background, focus trap, Escape, focus restored).
* Equipment management, retire (history kept), detail page and QR labels.
* Issue reports with reference numbers, symptoms per category, photo preview, assignment, resolution notes and history.
* Workflow Open, Assigned, In Progress, Resolved, Closed; equipment status is recalculated from all unresolved reports.
* Routine inspections with per-category checklists and optional linked reports.
* Dashboard from live data (system-wide, per floor or per room), clickable cards, activity, trends, rooms needing attention.
* Search, filters, sorting and backend pagination; CSV export of equipment, reports, maintenance and inspections (respecting room/floor filters).
* Full-width responsive layout, light and dark themes, keyboard and screen reader support.

## REST API (summary)
Auth routes are unchanged. Lists return `{ data, total, page, pages, limit }`. Equipment, reports, dashboard and exports accept `?room=CCL102` or `?floor=1` (room wins).
`/api/equipment` (list, `/all`, `/:id`, `/:id/details`, create, update, `/:id/retire`, guarded delete) | `/api/reports` (list, create, `PATCH /:id`) | `/api/inspections` (list, `/checklist/:type`, create) | `/api/dashboard/summary`, `/api/dashboard/activity` | `/api/layout` (list, `PUT` create/update room, `/rooms/summary`, `/:room/map`, `POST /:room/provision`) | `/api/users/technicians` | `/api/export/{equipment,reports,maintenance,inspections}`

## Scope notes (from proposal)
Out of scope: email/SMS notifications, other inventory integrations, sensor/AI detection, purchasing, multi-branch. The system targets a single building (24 computer laboratories) and is responsive in the browser.

## Tests
`node --test server/test` runs logic tests (room naming, 840 unique asset tags, idempotent initialization keys, validation, filters). They use a stubbed Mongoose, so they do **not** exercise a real database. See `docs/ROOMS_AND_MIGRATION.md` for the manual test checklist.

## Known limitations / next steps
* The 2D plan uses a grid (or `positions` stored on the room). There is no drag-and-drop editor, and shared equipment is placed in labelled areas rather than exact coordinates.
* Admin cannot create technician accounts from the UI: it needs a new admin-only backend endpoint (`POST /api/users`).
* Only PCs and six shared items are created per room; monitors, keyboards and mice can be added per workstation under Admin > Equipment.
* Instructor desk and projector screen are drawn as room furniture, not tracked equipment.
* Deployment (e.g. Render + MongoDB Atlas + Vercel/Netlify) is still to be set up.

## Update: dashboard, navbar and Lab Map redesign
* **Home** shows only the equipment summary, status distribution, reports and maintenance / inspections (system-wide, no room selector). "Recently updated equipment", "Recent issue reports" and "Recent activity" now live on the **Reports** page.
* **Lab Map** lists the real floors (Floor 1-4) and rooms by code (CCL101 ...). Legacy rooms without a CCL code (e.g. "Computer Lab 1") are no longer offered.
* Each room has exactly **35 PC slots** drawn on an SVG floor plan (14 + 14 pod seats, a side table, 5 stand-alone PCs) plus **4 wall fans**. Click a PC or fan to view its equipment; administrators can add or edit equipment there.
* `npm run init:rooms --prefix server` now creates the 24 rooms and their 4 fans only; PCs start empty. Add `-- --with-equipment` to also pre-create PC 1-35 and shared equipment. `npm run seed` (demo) still pre-creates everything.

## Update 2: login gate, fixtures, technicians
* The app opens on a **login page**; nothing is shown (and the API refuses requests) until the user logs in. Students can still create their own account there.
* Log out and the light/dark theme switch are inside the **account menu** (click the user icon in the navbar).
* **Lab layout:** row 1 on the left wall, rows 2 and 3 in the middle, row 4 on the right wall, row 5 at the back (7 PCs each = 35). Instructor desk ahead of rows 2-3 with the projector beside it, air conditioner on the left wall, 4 electric fans in the walkways.
* **Admin > Rooms > Edit:** place the air conditioner, projector and each electric fan in a corner or against a wall; the Lab Map follows the saved placement. Printers, routers, switches and UPS are no longer created per room (the main server, switches and UPS are in CCL303).
* **Admin > Technicians:** administrators can create technician accounts (`POST /api/users`) and see all staff accounts.
* **Home:** "Reports over time" chart with Today / Week / Month / Year (`GET /api/dashboard/trend?range=`). Equipment lists show 10 records per page.
* Existing databases: run `npm run init:rooms --prefix server` once to rename old "Wall Fan" records to "Electric Fan" and add any missing fans.
