const Counter = require('../models/Counter'), Equipment = require('../models/Equipment'), Report = require('../models/Report'), Inspection = require('../models/Inspection');
const { ACTIVE, ISSUE_CATEGORIES, URGENCY } = require('../config/constants');
const { isId } = require('./queries');
const fail = (m, status = 400) => Object.assign(new Error(m), { status });

async function nextRef() {
  const c = await Counter.findOneAndUpdate({ _id: 'report' }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return 'REP-' + String(c.seq).padStart(5, '0');
}

// Recalculates operational status from the unresolved reports (and the latest inspection).
// Retired or Replaced equipment is never touched.
async function syncStatus(equipmentId) {
  const eq = await Equipment.findById(equipmentId);
  if (!eq || eq.archived || eq.status === 'Replaced') return eq;
  const active = await Report.find({ equipmentId, status: { $in: ACTIVE } }).select('status urgency issueCategory');
  let s;
  if (!active.length) {
    const last = await Inspection.findOne({ equipmentId }).sort('-createdAt').select('overall reportId');
    s = last && last.overall === 'Fail' && !last.reportId ? 'Needs Attention' : 'Working';
  } else if (active.some(r => r.status === 'In Progress')) s = 'Under Repair';
  else if (active.some(r => r.urgency === 'High' || ['Broken', 'Needs Replacement', 'Missing'].includes(r.issueCategory))) s = 'Broken';
  else s = 'Needs Attention';
  if (eq.status !== s) { eq.status = s; await eq.save(); }
  return eq;
}

async function createReport(user, b, file) {
  if (!isId(b.equipmentId)) throw fail('Select the equipment');
  const eq = await Equipment.findById(b.equipmentId);
  if (!eq || eq.archived) throw fail('Equipment not found or already retired', 404);
  if (!ISSUE_CATEGORIES.includes(b.issueCategory)) throw fail('Select an issue category');
  if (!(b.issueType || '').trim()) throw fail('Select a symptom');
  if (!URGENCY.includes(b.urgency)) throw fail('Select an urgency level');
  if ((b.description || '').trim().length < 10) throw fail('Describe the problem (at least 10 characters)');
  const r = await Report.create({
    refNo: await nextRef(), equipmentId: eq._id, issueCategory: b.issueCategory, issueType: b.issueType, description: b.description, urgency: b.urgency,
    reporterId: user._id, photoUrl: file ? '/uploads/' + file.filename : '', history: [{ status: 'Open', note: 'Report submitted', by: user.fullName }]
  });
  eq.lastReported = new Date(); await eq.save();
  await syncStatus(eq._id);
  return r;
}
module.exports = { nextRef, syncStatus, createReport, fail };
