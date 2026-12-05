// Logic-only tests: run with `node --test server/test` (no MongoDB needed). Mongoose is replaced by a tiny stub, so these verify
// room naming, asset tags, seed operations, query building and validation rules - NOT real database behaviour.
const test = require('node:test'), assert = require('node:assert/strict'), Module = require('node:module');
const store = { layouts: {}, bulk: [], find: [] };
class Schema { constructor(d) { this.d = d; this.idx = []; this.hooks = {}; } index(...a) { this.idx.push(a); return this; } pre(n, f) { this.hooks[n] = f; } virtual() { return { get() {} }; } set() {} }
Schema.Types = { ObjectId: 'ObjectId' };
const models = {};
const mongooseStub = { Schema, model: (name, schema) => (models[name] ||= { name, schema }) };
const orig = Module._load;
Module._load = function (req, ...r) { return req === 'mongoose' ? mongooseStub : orig.call(this, req, ...r); };

const C = require('../config/constants');
const Layout = require('../models/Layout'), Equipment = require('../models/Equipment');
Layout.findOne = async q => store.layouts[q.room] || null;
// Existing records used by the placement rules: only same room + workstation matters here
Equipment.findOne = async q => (store.pcs || []).find(p => p.room === q.room && p.workstation === q.workstation && p._id !== q._id?.$ne) || null;
Equipment.bulkWrite = async ops => { store.bulk.push(...ops); return { upsertedCount: ops.length }; };
Equipment.find = q => { store.find.push(q); return { distinct: async () => ['id1', 'id2'] }; };
const rooms = require('../services/rooms'), Q = require('../services/queries');
const layoutFor = room => (store.layouts[room] = { room, rows: 5, seats: 7, workstationCount: 35, positions: [] });

test('24 rooms follow CCL + floor + two-digit number', () => {
  assert.equal(C.ROOM_NAMES.length, 24);
  assert.deepEqual(C.ROOM_NAMES.slice(0, 6), ['CCL101', 'CCL102', 'CCL103', 'CCL104', 'CCL105', 'CCL106']);
  assert.equal(C.ROOM_NAMES[23], 'CCL406');
  assert.deepEqual(C.parseRoom('CCL102'), { floor: 1, number: 2 });
  assert.deepEqual(C.parseRoom('ccl206'), { floor: 2, number: 6 });
  assert.equal(C.parseRoom('Computer Lab 1'), null);
});

test('provisioning every room yields 840 uniquely tagged PCs named PC 1-35', async () => {
  C.ROOM_NAMES.forEach(layoutFor); store.bulk.length = 0;
  for (const r of C.ROOM_NAMES) await rooms.provisionRoom(r);
  const docs = store.bulk.map(o => o.updateOne), tags = docs.map(d => d.filter.assetTag);
  assert.equal(new Set(tags).size, tags.length, 'asset tags must be unique');
  const pcs = docs.filter(d => d.update.$setOnInsert.type === 'Desktop PC');
  assert.equal(pcs.length, 840);
  const shared = C.SHARED_DEFAULTS.reduce((n, [, , count]) => n + (count || 1), 0);   // projector + two air conditioners
  assert.equal(shared, 3);
  assert.equal(docs.length, 24 * (35 + shared));
  assert.ok(docs.every(d => d.upsert === true && Object.keys(d.update).join() === '$setOnInsert'), 'only $setOnInsert upserts: re-running never overwrites');
  const find = (room, n) => pcs.map(d => d.update.$setOnInsert).find(x => x.room === room && x.workstation === n);
  assert.equal(find('CCL102', 1).assetTag, 'CCL102-PC01'); assert.equal(find('CCL102', 1).name, 'PC 1');
  assert.equal(find('CCL201', 1).assetTag, 'CCL201-PC01'); assert.equal(find('CCL201', 1).name, 'PC 1');
  assert.equal(find('CCL102', 1).floor, 1); assert.equal(find('CCL406', 35).floor, 4);
  assert.deepEqual([find('CCL101', 8).row, find('CCL101', 8).seat], [2, 1]);
  assert.deepEqual([find('CCL101', 35).row, find('CCL101', 35).seat], [5, 7]);
  for (const r of C.ROOM_NAMES) assert.equal(pcs.filter(d => d.update.$setOnInsert.room === r).length, 35);
});

test('running initialization twice produces identical upsert keys (idempotent)', async () => {
  store.bulk.length = 0; await rooms.provisionRoom('CCL102'); const a = store.bulk.map(o => o.updateOne.filter.assetTag);
  store.bulk.length = 0; await rooms.provisionRoom('CCL102'); const b = store.bulk.map(o => o.updateOne.filter.assetTag);
  assert.deepEqual(a, b);
});

test('workstation validation', async () => {
  layoutFor('CCL102');
  assert.deepEqual(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 36 }).catch(e => e.message), 'CCL102 has workstations PC 1 to PC 35');
  assert.match(await rooms.resolveWorkstation({ room: 'CCL999', workstation: 1 }).catch(e => e.message), /does not exist/);
  assert.deepEqual(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 15 }), { room: 'CCL102', workstation: 15, row: 3, seat: 1 });
  store.layouts.CCL102.positions = [{ number: 15, row: 1, col: 7 }];
  assert.deepEqual(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 15 }), { room: 'CCL102', workstation: 15, row: 1, seat: 7 }, 'custom positions override the grid');
});

test('placement rules: desktops only at a PC, wall fixtures only shared, never two desktops on one PC', async () => {
  layoutFor('CCL102'); store.pcs = [];
  assert.match(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 0, type: 'Desktop PC' }).catch(e => e.message), /must be assigned to a workstation/);
  assert.match(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 3, type: 'Air Conditioner' }).catch(e => e.message), /mounted in the room/);
  assert.deepEqual(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 0, type: 'Electric Fan' }), { room: 'CCL102', workstation: 0 });
  assert.deepEqual(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 0, type: 'Monitor' }), { room: 'CCL102', workstation: 0 }, 'other equipment may be shared');
  assert.deepEqual(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 3, type: 'Monitor' }), { room: 'CCL102', workstation: 3, row: 1, seat: 3 });
  assert.deepEqual(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 7, type: 'Desktop PC' }), { room: 'CCL102', workstation: 7, row: 1, seat: 7 });
  store.pcs = [{ room: 'CCL102', workstation: 7, type: 'Desktop PC', assetTag: 'CCL102-PC07', _id: 'pc7' }];
  const err = await rooms.resolveWorkstation({ room: 'CCL102', workstation: 7, type: 'Desktop PC' }).catch(e => e);
  assert.equal(err.status, 409);
  assert.match(err.message, /already has CCL102-PC07/);
  assert.deepEqual(await rooms.resolveWorkstation({ room: 'CCL102', workstation: 7, type: 'Desktop PC' }, { _id: 'pc7' }), { room: 'CCL102', workstation: 7, row: 1, seat: 7 }, 'a record may keep its own PC');
});

test('equipment filters: room, floor, PC search', () => {
  assert.equal(Q.equipmentQuery({ room: 'CCL102' }).room, 'CCL102');
  assert.equal(Q.equipmentQuery({ floor: '2' }).floor, 2);
  assert.equal(Q.equipmentQuery({ room: 'CCL102', floor: '2' }).floor, undefined, 'room wins over floor');
  const f = Q.equipmentQuery({ search: 'PC 1' }).$and[0].$or;
  assert.deepEqual(f[0], { workstation: 1, type: 'Desktop PC' });
  assert.deepEqual(Q.equipmentQuery({ search: 'pc01' }).$and[0].$or[0], { workstation: 1, type: 'Desktop PC' });
  assert.ok(Q.equipmentQuery({ search: 'CCL102-PC01' }).$and[0].$or.some(c => c.assetTag && c.assetTag.test('CCL102-PC01')));
  assert.equal(Q.equipmentQuery({}).archived.$ne, true);
});

test('report filters resolve a room to its equipment ids', async () => {
  store.find.length = 0;
  const f = await Q.reportQuery({ room: 'CCL102' }, { role: 'admin', _id: 'u' });
  assert.deepEqual(f.$and[0], { equipmentId: { $in: ['id1', 'id2'] } });
  assert.deepEqual(store.find[0], { room: 'CCL102' });
  assert.deepEqual(Q.scopeFilter({ floor: 'abc' }), {});
});

test('model declares the unique one-active-PC-per-workstation index and legacy-safe layout', () => {
  const u = Equipment.schema.idx.find(i => i[1] && i[1].unique && i[1].partialFilterExpression);
  assert.deepEqual(u[0], { room: 1, workstation: 1 });
  assert.equal(Layout.schema.d.workstationCount.default, undefined, 'legacy layouts must not silently get 35 workstations');
});

test('every room gets 4 uniquely tagged electric fans, idempotently', async () => {
  C.ROOM_NAMES.forEach(layoutFor); store.bulk.length = 0;
  for (const r of C.ROOM_NAMES) await rooms.provisionFans(r);
  const docs = store.bulk.map(o => o.updateOne), tags = docs.map(d => d.filter.assetTag);
  assert.equal(docs.length, 24 * 4); assert.equal(new Set(tags).size, tags.length);
  assert.ok(docs.every(d => d.update.$setOnInsert.type === 'Electric Fan' && d.update.$setOnInsert.workstation === 0 && d.upsert === true));
  assert.deepEqual(tags.slice(0, 4), ['CCL101-FAN01', 'CCL101-FAN02', 'CCL101-FAN03', 'CCL101-FAN04']);
});

test('pcs:false creates only shared fixtures (two air conditioners and a projector), and no printers / routers / switches / UPS', async () => {
  layoutFor('CCL102'); store.bulk.length = 0; await rooms.provisionRoom('CCL102', { pcs: false });
  const docs = store.bulk.map(o => o.updateOne);
  assert.deepEqual(docs.map(d => d.update.$setOnInsert.type).sort(), ['Air Conditioner', 'Air Conditioner', 'Projector']);
  assert.deepEqual(docs.filter(d => d.update.$setOnInsert.type === 'Air Conditioner').map(d => d.filter.assetTag).sort(), ['CCL102-AC01', 'CCL102-AC02']);
});
test('placement zones accept corners and walls', () => {
  ['front-left', 'front-right', 'back-left', 'back-right', 'left-wall', 'left-wall-front', 'left-wall-back', 'right-wall', 'front-wall', 'back-wall'].forEach(z => assert.ok(C.SHARED_ZONES.includes(z), z));
});
