const router = require('express').Router();
const Equipment = require('../models/Equipment'), Report = require('../models/Report'), Maintenance = require('../models/Maintenance'), Inspection = require('../models/Inspection');
const { auth } = require('../middleware/auth');
const { equipmentQuery, reportQuery, populateReport, isId, hasScope, scopedEquipmentIds } = require('../services/queries');
// Room / floor filter for exports that are keyed by equipmentId
const scopeIds = async q => (hasScope(q) ? { equipmentId: isId(q.equipmentId) ? q.equipmentId : { $in: await scopedEquipmentIds(q) } } : {});
const LIMIT = 10000;
// Quoted CSV cell. A leading =, +, - or @ is prefixed with an apostrophe so spreadsheet apps cannot run user text as a formula.
const cell = v => { const s = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
const dt = d => (d ? new Date(d).toLocaleString('sv-SE', { timeZone: 'Asia/Manila' }).slice(0, 16) : '');
const toCsv = (head, rows) => '\ufeff' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
const dateRange = (q, key = 'createdAt') => (q.from || q.to ? { [key]: { ...(q.from && { $gte: new Date(q.from) }), ...(q.to && { $lte: new Date(new Date(q.to).getTime() + 864e5 - 1) }) } } : {});

const EXPORTS = {
  async equipment(q) {
    const d = await Equipment.find(equipmentQuery(q)).sort('assetTag').limit(LIMIT);
    return [['Asset Tag', 'Name', 'Category', 'Brand', 'Model', 'Serial Number', 'Room', 'Floor', 'Workstation', 'Row', 'Seat', 'Status', 'Retired', 'Date Registered', 'Last Inspection', 'Last Reported', 'Remarks'],
        d.map(e => [e.assetTag, e.name, e.type, e.brand, e.model, e.serialNumber, e.room, e.floor || '', e.workstation || '', e.row || '', e.seat || '', e.status, e.archived ? 'Yes' : 'No', dt(e.dateAdded), dt(e.lastInspection), dt(e.lastReported), e.remarks])];
  },
  async reports(q, user) {
    const d = await populateReport(Report.find(await reportQuery(q, user)).sort('-reportDate').limit(LIMIT));
    return [['Reference', 'Date Submitted', 'Room', 'Asset Tag', 'Equipment', 'Category', 'Issue Category', 'Symptom', 'Description', 'Urgency', 'Reporter', 'Technician', 'Status', 'Resolution Notes', 'Resolved', 'Closed'],
      d.map(r => [r.refNo, dt(r.reportDate), r.equipmentId?.room, r.equipmentId?.assetTag, r.equipmentId?.name, r.equipmentId?.type, r.issueCategory, r.issueType, r.description, r.urgency, r.reporterId?.fullName, r.assignedTo?.fullName, r.status, r.resolutionNotes, dt(r.resolvedAt), dt(r.closedAt)])];
  },
  async maintenance(q) {
    const f = { ...dateRange(q), ...(isId(q.equipmentId) && { equipmentId: q.equipmentId }), ...(await scopeIds(q)) };
    const d = await Maintenance.find(f).sort('-createdAt').limit(LIMIT).populate('equipmentId', 'assetTag name').populate('reportId', 'refNo').populate('technicianId', 'fullName');
    return [['Date', 'Asset Tag', 'Equipment', 'Report', 'Technician', 'Type', 'Repair Action', 'Notes'],
      d.map(m => [dt(m.createdAt), m.equipmentId?.assetTag, m.equipmentId?.name, m.reportId?.refNo, m.technicianId?.fullName, m.kind, m.action, m.note])];
  },
  async inspections(q) {
    const f = { ...dateRange(q), ...(['Pass', 'Fail'].includes(q.overall) && { overall: q.overall }), ...(isId(q.equipmentId) && { equipmentId: q.equipmentId }), ...(await scopeIds(q)) };
    const d = await Inspection.find(f).sort('-createdAt').limit(LIMIT).populate('equipmentId', 'assetTag name').populate('inspectorId', 'fullName').populate('reportId', 'refNo');
    return [['Date', 'Asset Tag', 'Equipment', 'Inspector', 'Overall Result', 'Failed Items', 'Remarks', 'Related Report'],
      d.map(i => [dt(i.createdAt), i.equipmentId?.assetTag, i.equipmentId?.name, i.inspectorId?.fullName, i.overall, i.items.filter(x => x.result === 'Fail').map(x => x.label).join('; '), i.remarks, i.reportId?.refNo])];
  }
};
router.get('/:type', auth(['admin']), async (req, res, next) => {
  try {
    if (!EXPORTS[req.params.type]) return res.status(404).json({ message: 'Unknown export type' });
    const [head, rows] = await EXPORTS[req.params.type](req.query, req.user);
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${req.params.type}.csv"` }).send(toCsv(head, rows));
  } catch (e) { next(e); }
});
module.exports = router;
