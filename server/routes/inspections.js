const router = require('express').Router();
const Inspection = require('../models/Inspection'), Equipment = require('../models/Equipment'), Report = require('../models/Report');
const { auth } = require('../middleware/auth');
const { STAFF, CHECKLISTS } = require('../config/constants');
const { paging, pageResult, isId } = require('../services/queries');
const { createReport, fail } = require('../services/reports');

router.get('/checklist/:type', auth(STAFF), (req, res) => (CHECKLISTS[req.params.type] ? res.json(CHECKLISTS[req.params.type]) : res.status(404).json({ message: 'Unknown category' })));

router.get('/', auth(STAFF), async (req, res, next) => {
  try {
    const p = paging(req.query), f = isId(req.query.equipmentId) ? { equipmentId: req.query.equipmentId } : {};
    const [data, total] = await Promise.all([Inspection.find(f).sort('-createdAt').skip(p.skip).limit(p.limit).populate('inspectorId', 'fullName').populate('equipmentId', 'assetTag name').populate('reportId', 'refNo'), Inspection.countDocuments(f)]);
    res.json(pageResult(data, total, p));
  } catch (e) { next(e); }
});

router.post('/', auth(STAFF), async (req, res, next) => {
  try {
    const { equipmentId, items, remarks, createReport: rep } = req.body;
    if (!isId(equipmentId)) throw fail('Select the equipment');
    const eq = await Equipment.findById(equipmentId);
    if (!eq || eq.archived) throw fail('Equipment not found or retired', 404);
    const list = CHECKLISTS[eq.type];
    if (!Array.isArray(items) || items.length !== list.length || !list.every((l, i) => items[i] && items[i].label === l && ['Pass', 'Fail', 'Not Applicable'].includes(items[i].result)))
      throw fail('Every checklist item needs a result');
    const failed = items.filter(i => i.result === 'Fail');
    const ins = await Inspection.create({ equipmentId: eq._id, inspectorId: req.user._id, items, remarks: remarks || '', overall: failed.length ? 'Fail' : 'Pass' });
    eq.lastInspection = ins.createdAt;
    if (failed.length && eq.status === 'Working') eq.status = 'Needs Attention'; // findings decide; a pass never changes status
    await eq.save();
    let report = null;
    if (failed.length && rep) {
      report = await createReport(req.user, { equipmentId: eq._id, issueCategory: rep.issueCategory || 'Malfunctioning', issueType: rep.issueType || 'Failed inspection', urgency: rep.urgency || 'Medium',
        description: rep.description || `Failed inspection items: ${failed.map(i => i.label).join('; ')}.` });
      ins.reportId = report._id; await ins.save();
    }
    res.status(201).json({ inspection: ins, report });
  } catch (e) { next(e); }
});
module.exports = router;
