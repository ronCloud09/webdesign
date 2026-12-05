const router = require('express').Router();
const Equipment = require('../models/Equipment'), Report = require('../models/Report'), Maintenance = require('../models/Maintenance'), Inspection = require('../models/Inspection');
const { auth } = require('../middleware/auth');
const { STAFF, ACTIVE } = require('../config/constants');
const { paging, pageResult, equipmentQuery, isId } = require('../services/queries');
const { resolveWorkstation } = require('../services/rooms');
const SORTS = ['name', '-name', 'room workstation', 'workstation', 'room', '-room', 'assetTag', '-assetTag', 'status', '-status', 'dateAdded', '-dateAdded', 'lastReported', '-lastReported'];
const FIELDS = ['assetTag', 'name', 'type', 'brand', 'model', 'serialNumber', 'room', 'workstation', 'row', 'seat', 'status', 'remarks'];
const pick = b => Object.fromEntries(FIELDS.filter(k => b[k] !== undefined).map(k => [k, b[k]]));
const bad = (res, m, c = 400) => res.status(c).json({ message: m });
const checkId = (req, res, next) => (isId(req.params.id) ? next() : bad(res, 'Equipment not found', 404));

router.get('/', async (req, res, next) => {
  try {
    const p = paging(req.query), f = equipmentQuery(req.query);
    const [data, total] = await Promise.all([
      Equipment.find(f).sort(SORTS.includes(req.query.sort) ? req.query.sort : 'assetTag').skip(p.skip).limit(p.limit), Equipment.countDocuments(f)]);
    res.json(pageResult(data, total, p));
  } catch (e) { next(e); }
});
// Lightweight list of active equipment for dropdowns; filter with ?room=CCL102 or ?floor=1 (an unfiltered call returns every room)
router.get('/all', async (req, res, next) => {
  try { res.json(await Equipment.find(equipmentQuery({ room: req.query.room, floor: req.query.floor })).sort('room workstation assetTag').select('assetTag name type status room floor workstation row seat location').limit(2000)); } catch (e) { next(e); }
});
router.get('/:id', checkId, async (req, res, next) => {
  try { const e = await Equipment.findById(req.params.id); e ? res.json(e) : bad(res, 'Equipment not found', 404); } catch (e) { next(e); }
});
router.get('/:id/details', checkId, auth(), async (req, res, next) => {
  try {
    const eq = await Equipment.findById(req.params.id);
    if (!eq) return bad(res, 'Equipment not found', 404);
    // Every signed-in user can read every report about a unit (the Reports page lists them all); repair history is staff only
    const staff = STAFF.includes(req.user.role);
    const [reports, maintenance, inspections] = await Promise.all([
      Report.find({ equipmentId: eq._id }).sort('-reportDate').limit(50).populate('reporterId', 'fullName').populate('assignedTo', 'fullName'),
      staff ? Maintenance.find({ equipmentId: eq._id }).sort('-createdAt').limit(50).populate('technicianId', 'fullName').populate('reportId', 'refNo') : [],
      staff ? Inspection.find({ equipmentId: eq._id }).sort('-createdAt').limit(50).populate('inspectorId', 'fullName').populate('reportId', 'refNo') : []
    ]);
    res.json({ equipment: eq, reports, maintenance, inspections });
  } catch (e) { next(e); }
});
router.post('/', auth(['admin']), async (req, res, next) => {
  try { const b = pick(req.body); res.status(201).json(await Equipment.create({ ...b, ...(await resolveWorkstation(b)), status: 'Working' })); } catch (e) { next(e); }
});
router.put('/:id', checkId, auth(['admin']), async (req, res, next) => {
  try {
    const eq = await Equipment.findById(req.params.id);
    if (!eq) return bad(res, 'Equipment not found', 404);
    const b = pick(req.body);
    // Category matters too: turning a shared item into a Desktop PC (or the reverse) has to pass the same placement rules
    if (['room', 'workstation', 'type'].some(k => b[k] !== undefined)) Object.assign(b, await resolveWorkstation(b, eq));
    if (b.status && b.status !== eq.status) {
      const n = await Report.countDocuments({ equipmentId: eq._id, status: { $in: ACTIVE } });
      if (b.status === 'Working' && n) return bad(res, `Cannot set Working: ${n} unresolved report(s) exist. Resolve them first.`, 409);
    }
    eq.set(b); await eq.save(); res.json(eq);
  } catch (e) { next(e); }
});
// Retire keeps all history; optionally marks the item as permanently replaced
router.post('/:id/retire', checkId, auth(['admin']), async (req, res, next) => {
  try {
    const eq = await Equipment.findById(req.params.id);
    if (!eq) return bad(res, 'Equipment not found', 404);
    eq.archived = true; eq.archivedAt = new Date();
    if (req.body.replaced) eq.status = 'Replaced';
    await eq.save(); res.json(eq);
  } catch (e) { next(e); }
});
// Permanent delete is only allowed when no history exists
router.delete('/:id', checkId, auth(['admin']), async (req, res, next) => {
  try {
    const q = { equipmentId: req.params.id };
    const [r, m, i] = await Promise.all([Report.countDocuments(q), Maintenance.countDocuments(q), Inspection.countDocuments(q)]);
    if (r + m + i) return bad(res, 'This equipment has history and cannot be deleted. Retire it instead.', 409);
    await Equipment.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' });
  } catch (e) { next(e); }
});
module.exports = router;
