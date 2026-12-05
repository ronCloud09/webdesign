# eLABorate - Improvement Summary

Review result: the first version had four equipment statuses, resolved any report by setting the equipment to Working, listed all records without pagination, and had no inspections, maintenance records, QR codes or themes. The Lab Map grouped equipment by text. These were the gaps addressed. Authentication (JWT, bcrypt, roles, `middleware/auth.js`, `routes/auth.js`) was **not modified**.

## Equipment management
* Categories (13) and statuses (5: Working, Needs Attention, Broken, Under Repair, Replaced) are defined once on the server (`config/constants.js`) and mirrored in `client/src/api.js`.
* New fields: brand, model, serial number (optional), room, row, seat, last inspection, remarks, retired flag. Optional fields are not required.
* Detail page with information, active issues, previous reports, maintenance history, inspection history, status update, retire and QR label.
* Retire keeps all history (optionally marks the unit Replaced). Permanent delete is refused when any report, maintenance or inspection record exists.
* Manually setting Working is refused while unresolved reports exist.

## Issue reporting
* Reference numbers (REP-00001), issue category (Broken, Needs Replacement, Malfunctioning, Missing, Other), category-specific symptoms, assigned technician, resolved and closed dates.
* Workflow statuses: Open, Assigned, In Progress, Resolved, Closed (kept separate from equipment status).
* Form: required markers, inline validation, busy state against double submit, confirmation with reference number, photo preview and removal, values kept on server error.
* Reports page: search (reference or equipment), filters (status, unresolved only, urgency, equipment category, date range), newest first, backend pagination, filters stored in the URL.
* History entries have stable `_id`s and are only ever appended.

## Maintenance and inspections
* Status is recalculated from all unresolved reports (`services/reports.js: syncStatus`): In Progress gives Under Repair; High urgency or Broken/Needs Replacement/Missing gives Broken; otherwise Needs Attention; none gives Working. Resolving one report leaves the others reflected.
* Technicians: accept tasks, progress notes, repair actions, resolution notes (10+ characters required to resolve or close), "my assigned tasks" filter. Admins: assign technicians. Existing role permissions are unchanged. Maintenance records are stored in a new collection.
* Inspections: per-category checklists, Pass/Fail/Not Applicable per item, overall result, remarks, optional linked report for failures. A pass never changes equipment status; a failure marks a Working unit Needs Attention.

## Dashboard and analytics
* All figures come from the database (`/api/dashboard/summary`): totals, five statuses, open reports, high urgency, awaiting inspection (none in 30 days), recently updated equipment, status distribution, 14-day report trend, maintenance overview, inspection summary, recent reports and recent activity. Cards link to filtered lists. Loading, empty and error states included.

## Laboratory map
* Room layouts (rows x seats) are stored in the database and configured by admins. Each workstation shows its equipment with the worst status; selecting one lists items with details, report and inspect actions. Equipment not at a workstation is listed separately.

## User interface and accessibility
* Emojis and gradients removed; flat neutral design, plain text navigation, status badges with text labels.
* Light and dark themes through CSS variables, saved in localStorage.
* 16px body text, 44px touch targets, labelled fields, visible focus, skip link, accessible confirm dialog, aria-live messages, tables that stack on phones, no browser alert/confirm dialogs.
* QR labels (download PNG or print) open the equipment page; from there users can report an issue.

## Performance and reliability
* Backend pagination (max 100 per page), indexes on searched and filtered fields, one request per view, shared fetch hook with error handling.
* CSV exports for equipment, reports, maintenance and inspections; equipment and reports exports follow the filters on screen; dates formatted `YYYY-MM-DD HH:mm` (Asia/Manila).

## Files
**New:** server/config/constants.js; server/models/{Maintenance,Inspection,Layout,Counter}.js; server/services/{queries,reports}.js; server/routes/{inspections,dashboard,layout,users}.js; client/src/ui.jsx; client/src/ExportButton.jsx; client/src/pages/{EquipmentDetail,Inspect,NewReport}.jsx; docs/IMPROVEMENTS.md.
**Modified:** server/server.js, seed.js, models/{Equipment,Report}.js, routes/{equipment,reports,export}.js; client/package.json; client/src/{App.jsx,api.js,index.css}; client/src/pages/{Home,Equipment,Reports,LabMap,Admin,Login}.jsx; README.md; docs/WEEKLY_REPORT.md.
**Removed:** `GET /api/equipment/stats` (replaced by `/api/dashboard/summary`).

## Schema changes
Equipment: + brand, model, serialNumber, room, row, seat, lastInspection, remarks, archived, archivedAt, timestamps; `location` is now derived; status adds Replaced; `type` now has 13 values. Report: + refNo, issueCategory, assignedTo, resolvedAt; statuses add Assigned. New collections: Maintenance, Inspection, Layout, Counter. Existing data must be re-seeded or migrated (the seed script clears collections).

## New dependency
`qrcode` (client only).

## Testing status (honest)
Run in the build environment (no network, no MongoDB, packages not installable):
* Syntax check of all server files (`node --check`): passed.
* Syntax parse of all 14 client files: passed.
* Scan for emoji characters: none.
* Status-recalculation rule exercised on sample inputs: matches the intended outcomes.

**Not tested:** anything requiring a running app or database (API calls, uploads, pagination, exports, inspections, QR scanning, themes, responsive layout, keyboard and screen reader use). Please run the checklist in `docs/WEEKLY_REPORT.md` and expect to fix small bugs on first run.

## Remaining limitations
* No database transactions (they need a MongoDB replica set); related writes are sequential.
* Student visibility of maintenance and inspection history is limited to staff, as before.
* Equipment from the old schema needs migration; there is no migration script.
* No automated test suite.

## Room structure redesign
Added 24 rooms (CCL101-CCL406) with PC 1-35 each, a 2D floor plan, a shared modal system, a shared room scope and a new design system. Details, commands and migration notes: `docs/ROOMS_AND_MIGRATION.md`.
