// Room / workstation helpers. Nothing here deletes data: every write is an upsert with $setOnInsert, so existing records are never overwritten.
const Layout = require('../models/Layout'), Equipment = require('../models/Equipment');
const { ROOM_NAMES, PCS_PER_ROOM, FANS_PER_ROOM, fanTag, DEFAULT_ROWS, DEFAULT_COLS, parseRoom, pcTag, SHARED_DEFAULTS, pad } = require('../config/constants');
const fail = (m, status = 400) => Object.assign(new Error(m), { status });
const capacity = L => L.workstationCount || L.rows * L.seats;

// Default grid position of workstation n (row-major, 1-based)
const gridPos = (n, cols) => ({ row: Math.ceil(n / cols), seat: ((n - 1) % cols) + 1 });

// Validates room + workstation on create/update and derives row/seat. Returns the normalised fields.
async function resolveWorkstation(body, current = {}) {
  const room = (body.room !== undefined ? body.room : current.room) || '';
  const ws = Number(body.workstation !== undefined ? body.workstation : current.workstation) || 0;
  if (!String(room).trim()) throw fail('Room is required');
  const L = await Layout.findOne({ room: String(room).trim() });
  if (!L) throw fail(`Room "${room}" does not exist. Create it under Admin > Rooms first.`);
  const out = { room: L.room, workstation: ws };
  if (ws) {
    if (!Number.isInteger(ws) || ws < 1 || ws > capacity(L)) throw fail(`${L.room} has workstations PC 1 to PC ${capacity(L)}`);
    const pos = (L.positions || []).find(p => p.number === ws);
    Object.assign(out, pos ? { row: pos.row, seat: pos.col } : gridPos(ws, L.seats));
  } else if (current.workstation > 0) { out.row = 0; out.seat = 0; }   // moved from a desk to shared equipment (legacy row/seat on shared items is left alone)
  return out;
}

async function ensureLayout(room, opts = {}) {
  const p = parseRoom(room);
  const rows = opts.rows || DEFAULT_ROWS, seats = opts.seats || DEFAULT_COLS;
  const res = await Layout.updateOne({ room }, { $setOnInsert: { room, floor: p ? p.floor : 0, roomNumber: p ? p.number : 0, rows, seats, workstationCount: opts.workstationCount || PCS_PER_ROOM, positions: [], sharedPlacements: [] } }, { upsert: true });
  return res.upsertedCount > 0;
}

// Creates PC 1..N and the default shared equipment for one room. Safe to run repeatedly.
async function provisionRoom(room, { shared = true, pcs = true } = {}) {
  const L = await Layout.findOne({ room });
  if (!L) throw fail(`Room "${room}" does not exist`, 404);
  const p = parseRoom(room), floor = p ? p.floor : L.floor || 0, now = new Date(), ops = [];
  const base = { brand: '', model: '', serialNumber: '', remarks: '', status: 'Working', archived: false, archivedAt: null, lastInspection: null, lastReported: null, dateAdded: now };
  for (let n = 1; pcs && n <= capacity(L); n++) {
    const pos = (L.positions || []).find(x => x.number === n), { row, seat } = pos ? { row: pos.row, seat: pos.col } : gridPos(n, L.seats), assetTag = pcTag(room, n);
    ops.push({ updateOne: { filter: { assetTag }, update: { $setOnInsert: { ...base, assetTag, name: `PC ${n}`, type: 'Desktop PC', room, floor, workstation: n, row, seat, location: `${room}, PC ${n}` } }, upsert: true } });
  }
  if (shared) SHARED_DEFAULTS.forEach(([type, prefix, name, brand, model]) => {
    const assetTag = `${room}-${prefix}${pad(1)}`;
    ops.push({ updateOne: { filter: { assetTag }, update: { $setOnInsert: { ...base, assetTag, name, type, brand, model, room, floor, workstation: 0, row: 0, seat: 0, location: room } }, upsert: true } });
  });
  let created = 0, skipped = 0;
  try { created = (await Equipment.bulkWrite(ops, { ordered: false })).upsertedCount; }
  catch (e) { // e.g. an admin already registered a different active PC at that workstation: skip it, keep going
    if (!e.writeErrors) throw e;
    skipped = e.writeErrors.length; created = e.result?.upsertedCount ?? e.result?.nUpserted ?? 0;
  }
  return { room, created, existing: ops.length - created - skipped, skipped };
}

// Creates the 4 electric fans of one room (type 'Wall Fan', not tied to a workstation). Safe to run repeatedly.
async function provisionFans(room) {
  const L = await Layout.findOne({ room });
  if (!L) throw fail(`Room "${room}" does not exist`, 404);
  const p = parseRoom(room), floor = p ? p.floor : L.floor || 0, now = new Date(), ops = [];
  for (let n = 1; n <= FANS_PER_ROOM; n++) {
    const assetTag = fanTag(room, n);
    ops.push({ updateOne: { filter: { assetTag }, update: { $setOnInsert: { assetTag, name: `Fan ${n}`, type: 'Electric Fan', brand: '', model: '', serialNumber: '', remarks: '', status: 'Working', archived: false, archivedAt: null, lastInspection: null, lastReported: null, dateAdded: now, room, floor, workstation: 0, row: 0, seat: 0, location: room } }, upsert: true } });
  }
  const created = (await Equipment.bulkWrite(ops, { ordered: false })).upsertedCount;
  return { room, created, existing: ops.length - created };
}

// Creates the 24 Layout documents (if missing) and provisions their equipment. Idempotent; never deletes or resets anything.
// By default only the room layouts and their 4 wall fans are created: the PCs start empty so that equipment is entered by hand on the Lab Map.
// Pass { equipment: true } (demo seed) to also create PC 1-35 and the default shared equipment.
async function initializeAllRooms({ log = () => {}, equipment = false } = {}) {
  // Fans created by an earlier version used the category 'Wall Fan'; they are electric fans
  if (typeof Equipment.updateMany === 'function') await Equipment.updateMany({ type: 'Wall Fan' }, { $set: { type: 'Electric Fan' } });
  const totals = { rooms: 0, roomsCreated: 0, created: 0, existing: 0, skipped: 0 };
  for (const room of ROOM_NAMES) {
    if (await ensureLayout(room)) totals.roomsCreated++;
    const f = await provisionFans(room);
    const r = equipment ? await provisionRoom(room) : { created: 0, existing: 0, skipped: 0 };
    r.created += f.created; r.existing += f.existing;
    totals.rooms++; totals.created += r.created; totals.existing += r.existing; totals.skipped += r.skipped;
    log(`${room}: ${r.created} created, ${r.existing} already present${r.skipped ? `, ${r.skipped} skipped` : ''}`);
  }
  return totals;
}
module.exports = { fail, capacity, gridPos, resolveWorkstation, ensureLayout, provisionRoom, provisionFans, initializeAllRooms };
