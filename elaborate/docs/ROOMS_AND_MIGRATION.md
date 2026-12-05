# Rooms, workstations and migration

## Model
* **Layout** (one per laboratory): `room` (e.g. `CCL102`), `floor`, `roomNumber`, `rows`, `seats` (columns), `workstationCount`, optional `positions [{number,row,col}]` and `sharedPlacements [{type,zone}]`. Defaults: 5 x 7, 35 workstations. `positions` overrides the grid per workstation; `sharedPlacements` chooses the area (front / utility / wall) per equipment category. Floor and room number are derived from names matching `CCL` + digit + two digits.
* **Equipment**: `assetTag` (unique), `name` (visible, e.g. `PC 1`), `type`, `room`, `floor`, `workstation` (0 = shared), `row`/`seat` (derived from the layout), status and metadata. A partial unique index (`room`, `workstation` for active Desktop PCs) makes a duplicate PC at a workstation impossible.
* Reports, inspections and maintenance reference equipment by `ObjectId`, never by display name, so "PC 1" in two rooms never collides. Room/floor filters on reports resolve to the equipment ids in that scope.
* Asset tags: `CCL102-PC01` ... `CCL102-PC35`; shared items `CCL102-PRN01`, `-PRJ01`, `-RTR01`, `-SW01`, `-UPS01`, `-AC01`. Per room: 35 PCs + 6 shared = 41; 24 rooms = 840 PCs + 144 shared = 984 records.

## Commands (all run from the project root; none run automatically)
1. `npm run init:rooms` - safe, idempotent. Upserts layouts and equipment using `$setOnInsert`, so existing records, users, reports, inspections and maintenance are untouched. Re-running creates nothing new. If an admin already registered a *different* active PC at a workstation, that tag is skipped and counted as "skipped".
2. `npm run migrate:rooms` (dry run) / `npm run migrate:rooms -- --apply` - for databases created before this version. Adds `floor`/`workstation` to equipment and `floor`/`roomNumber`/`workstationCount` to layouts. Legacy rooms (e.g. `Computer Lab 1`) keep their names and tags and show under "Other" on the Lab Map; nothing is deleted or renamed. Legacy workstation numbers are computed as `(row-1) x columns + seat`.
3. `npm run seed -- --yes` - destructive demo reset (see README). Never run against data you want to keep.

Existing deployments: run `migrate:rooms` first, then `init:rooms`. Start the server once afterwards so Mongoose builds the new indexes (or `init:rooms` syncs them). If index creation fails because legacy data already has two active Desktop PCs at one (room, workstation), resolve the duplicate and restart.

## Manual test checklist
1. Lab Map: Floor 1 > CCL102 shows PC 1 to PC 35 on a 5 x 7 plan; selecting PC 1 shows `CCL102-PC01`.
2. Report an issue for PC 1 from the panel: the modal opens without leaving the page, equipment is preselected, a reference number is shown, and PC 1's colour changes (e.g. High urgency Broken). Escape and Cancel close it and return focus to the button.
3. Switch to CCL201: its PC 1 is `CCL201-PC01` and unaffected.
4. Equipment/Reports: pick a room or floor; counts, search `PC 1`, `CCL102-PC01`, export CSV all respect it.
5. Walk the report workflow Open > Assigned > In Progress > Resolved > Closed; the Lab Map colour follows.
6. Inspect a PC with a failed item and create a linked report. Check light and dark themes at laptop width and at about 390 px.
7. Run `npm run init:rooms` twice: the second run reports 0 created.
