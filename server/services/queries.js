const Equipment = require('../models/Equipment'), Report = require('../models/Report');
const { ACTIVE, INSPECTION_DAYS } = require('../config/constants');
const rx = s => new RegExp(String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
const isId = v => /^[a-f\d]{24}$/i.test(String(v || ''));
const cutoff = () => new Date(Date.now() - INSPECTION_DAYS * 864e5);

function paging(q, def = 10) {
  const page = Math.max(1, parseInt(q.page) || 1), limit = Math.min(100, Math.max(1, parseInt(q.limit) || def));
  return { page, limit, skip: (page - 1) * limit };
}
const pageResult = (data, total, p) => ({ data, total, page: p.page, limit: p.limit, pages: Math.max(1, Math.ceil(total / p.limit)) });

// Room / floor scope shared by equipment, reports, dashboard and exports. A room wins over a floor.
function scopeFilter(q = {}) {
  if (q.room) return { room: String(q.room) };
  if (q.floor !== undefined && q.floor !== '' && Number.isInteger(Number(q.floor))) return { floor: Number(q.floor) };
  return {};
}
const hasScope = q => Object.keys(scopeFilter(q)).length > 0;
const scopedEquipmentIds = q => Equipment.find(scopeFilter(q)).distinct('_id');

function equipmentQuery(q = {}) {
  const f = { ...scopeFilter(q) }, and = [];
  if (q.archived === 'only') f.archived = true; else if (q.archived !== 'all') f.archived = { $ne: true };
  if (q.type) f.type = q.type;
  if (q.status) f.status = q.status;
  if (q.row !== undefined && q.row !== '') f.row = Number(q.row);
  if (q.inspection === 'awaiting') and.push({ status: { $ne: 'Replaced' } }, { $or: [{ lastInspection: null }, { lastInspection: { $lt: cutoff() } }] });
  if (q.inspection === 'inspected') f.lastInspection = { $gte: cutoff() };
  if (q.inspection === 'never') f.lastInspection = null;
  if (q.search) {
    const r = rx(q.search), pc = /^pc[\s-]*0*(\d{1,3})$/i.exec(String(q.search).trim());
    // "PC 1" / "pc01" means exactly workstation 1 (not PC 10-19); anything else is a text search that also covers asset tags such as CCL102-PC01
    const or = pc ? [{ workstation: Number(pc[1]), type: 'Desktop PC' }, { assetTag: r }] : ['name', 'assetTag', 'brand', 'model', 'serialNumber', 'location', 'room'].map(k => ({ [k]: r }));
    if (isId(q.search)) or.push({ _id: q.search });
    and.push({ $or: or });
  }
  if (and.length) f.$and = and;
  return f;
}

// Every signed-in user may read every report (the Reports page lists them all); only staff may change them (see routes/reports.js)
async function reportQuery(q = {}, user) {
  const f = {};
  if (q.mine === '1') f.assignedTo = user._id;
  if (q.active === '1') f.status = { $in: ACTIVE }; else if (q.status) f.status = q.status;
  if (q.urgency) f.urgency = q.urgency;
  if (q.technician && isId(q.technician)) f.assignedTo = q.technician;
  if (isId(q.equipmentId)) f.equipmentId = q.equipmentId;
  if (q.from || q.to) {
    f.reportDate = {};
    if (q.from) f.reportDate.$gte = new Date(q.from);
    if (q.to) f.reportDate.$lte = new Date(new Date(q.to).getTime() + 864e5 - 1);
  }
  const and = [];
  if (hasScope(q)) and.push({ equipmentId: { $in: await scopedEquipmentIds(q) } });
  if (q.category) and.push({ equipmentId: { $in: (await Equipment.find({ type: q.category }).select('_id')).map(e => e._id) } });
  if (q.q) {
    const ids = (await Equipment.find({ $or: [{ name: rx(q.q) }, { assetTag: rx(q.q) }] }).select('_id')).map(e => e._id);
    and.push({ $or: [{ refNo: rx(q.q) }, { equipmentId: { $in: ids } }] });
  }
  if (and.length) f.$and = and;
  return f;
}
const populateReport = qr => qr.populate('equipmentId', 'assetTag name type status room floor workstation location').populate('reporterId', 'fullName').populate('assignedTo', 'fullName');
module.exports = { rx, isId, paging, pageResult, scopeFilter, hasScope, scopedEquipmentIds, equipmentQuery, reportQuery, populateReport };
