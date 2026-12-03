const router = require('express').Router();
const Layout = require('../models/Layout'), Equipment = require('../models/Equipment'), Report = require('../models/Report');
const { auth } = require('../middleware/auth');
const optionalAuth = require('../middleware/optionalAuth');
const { STATUSES, ACTIVE, STAFF, SHARED_ZONES } = require('../config/constants');
const { fail, capacity, provisionRoom, provisionFans } = require('../services/rooms');
const enc = r => decodeURIComponent(r);

// All room layouts (array, as before). Optional ?floor=1
router.get('/', async (req, res, next) => {
  try { res.json(await Layout.find(req.query.floor !== undefined && req.query.floor !== '' ? { floor: Number(req.query.floor) } : {}).sort('floor roomNumber room')); } catch (e) { next(e); }
});

// One request that feeds the room selector: equipment counts per room and per status
router.get('/rooms/summary', async (req, res, next) => {
  try {
    const [layouts, groups] = await Promise.all([Layout.find().sort('floor roomNumber room'),
      Equipment.aggregate([{ $match: { archived: { $ne: true } } }, { $group: { _id: { room: '$room', status: '$status' }, n: { $sum: 1 } } }])]);
    const by = {};
    groups.forEach(g => { (by[g._id.room] ||= {})[g._id.status] = g.n; });
    res.json(layouts.map(L => {
      const st = Object.fromEntries(STATUSES.map(s => [s, (by[L.room] || {})[s] || 0]));
      return { room: L.room, floor: L.floor, roomNumber: L.roomNumber, total: Object.values(st).reduce((a, b) => a + b, 0), statuses: st, attention: st['Needs Attention'] + st.Broken + st['Under Repair'] };
    }));
  } catch (e) { next(e); }
});

// Everything the floor plan needs for one room, in a single request
router.get('/:room/map', optionalAuth, async (req, res, next) => {
  try {
    const room = enc(req.params.room), layout = await Layout.findOne({ room });
    if (!layout) throw fail('Room not found', 404);
    const equipment = await Equipment.find({ room, archived: { $ne: true } }).sort('workstation assetTag');
    // Active issue summaries: staff see all, students only their own, anonymous visitors none
    const f = { equipmentId: { $in: equipment.map(e => e._id) }, status: { $in: ACTIVE } };
    if (req.user && !STAFF.includes(req.user.role)) f.reporterId = req.user._id;
    const reports = req.user ? await Report.find(f).sort('-reportDate').select('refNo equipmentId issueCategory issueType urgency status reportDate').limit(500) : [];
    const issues = {};
    reports.forEach(r => { (issues[r.equipmentId] ||= []).push(r); });
    res.json({ layout, capacity: capacity(layout), equipment, issues });
  } catch (e) { next(e); }
});

// Create or update a room configuration (admin). Existing PCs are never moved or deleted by this call.
router.put('/', auth(['admin']), async (req, res, next) => {
  try {
    const b = req.body, room = String(b.room || '').trim();
    if (!room) throw fail('Room name is required');
    let L = await Layout.findOne({ room }); const isNew = !L; if (!L) L = new Layout({ room });
    ['rows', 'seats', 'workstationCount'].forEach(k => { if (b[k] !== undefined && b[k] !== '') L[k] = Number(b[k]); });
    if (isNew && b.workstationCount === undefined) L.workstationCount = undefined;
    if (b.floor !== undefined && b.floor !== '' && !/^CCL\d{3}$/i.test(room)) L.floor = Number(b.floor);
    if (Array.isArray(b.positions)) L.positions = b.positions;
    if (Array.isArray(b.sharedPlacements)) {
      if (b.sharedPlacements.some(p => !SHARED_ZONES.includes(p.zone))) throw fail('Invalid shared-equipment zone');
      L.sharedPlacements = b.sharedPlacements;
    }
    const used = await Equipment.findOne({ room, archived: { $ne: true } }).sort('-workstation').select('workstation');
    if (used && used.workstation > capacity({ workstationCount: L.workstationCount, rows: L.rows, seats: L.seats })) throw fail(`Cannot shrink ${room} below PC ${used.workstation}: that workstation has equipment`, 409);
    await L.save();
    res.status(isNew ? 201 : 200).json(L);
  } catch (e) { next(e); }
});

// Creates PC 1..N (unless pcs:false), the projector / air conditioner and the 4 electric fans for a configured room. Idempotent.
router.post('/:room/provision', auth(['admin']), async (req, res, next) => {
  try {
    const room = enc(req.params.room), r = await provisionRoom(room, { shared: req.body.shared !== false, pcs: req.body.pcs !== false }), f = await provisionFans(room);
    res.json({ ...r, created: r.created + f.created, existing: r.existing + f.existing });
  } catch (e) { next(e); }
});
module.exports = router;
