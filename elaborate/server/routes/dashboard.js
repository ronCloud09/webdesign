const router = require('express').Router();
const Equipment = require('../models/Equipment'), Report = require('../models/Report'), Inspection = require('../models/Inspection'), Maintenance = require('../models/Maintenance');
const { STATUSES, ACTIVE, INSPECTION_DAYS } = require('../config/constants');
const { equipmentQuery, scopeFilter, hasScope, scopedEquipmentIds } = require('../services/queries');
const TZ = 'Asia/Manila', day = d => new Date(d).toLocaleDateString('sv-SE', { timeZone: TZ });
// [{ _id, n }] -> { <key>: n }, the shape every count aggregate below is reduced to
const countBy = rows => Object.fromEntries(rows.map(r => [r._id, r.n]));

router.get('/summary', async (req, res, next) => {
  try {
    const scope = scopeFilter(req.query), scoped = hasScope(req.query), ids = scoped ? await scopedEquipmentIds(req.query) : null;
    const inScope = scoped ? { equipmentId: { $in: ids } } : {};   // reports, inspections and maintenance follow the selected floor / room
    const since30 = new Date(Date.now() - INSPECTION_DAYS * 864e5), since14 = new Date(Date.now() - 13 * 864e5);
    since14.setHours(0, 0, 0, 0);
    const [byStatus, open, high, awaiting, trend, insp, maint] = await Promise.all([
      Equipment.aggregate([{ $match: { archived: { $ne: true }, ...scope } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      Report.countDocuments({ ...inScope, status: { $in: ACTIVE } }),
      Report.countDocuments({ ...inScope, status: { $in: ACTIVE }, urgency: 'High' }),
      Equipment.countDocuments(equipmentQuery({ inspection: 'awaiting', room: req.query.room, floor: req.query.floor })),
      Report.aggregate([{ $match: { ...inScope, reportDate: { $gte: since14 } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$reportDate', timezone: TZ } }, n: { $sum: 1 } } }]),
      Inspection.aggregate([{ $match: { ...inScope, createdAt: { $gte: since30 } } }, { $group: { _id: '$overall', n: { $sum: 1 } } }]),
      Maintenance.countDocuments({ ...inScope, createdAt: { $gte: since30 } })
    ]);
    const st = countBy(byStatus), tr = countBy(trend), ins = countBy(insp);
    const days = Array.from({ length: 14 }, (_, i) => day(Date.now() - (13 - i) * 864e5));
    res.json({
      scope: { room: req.query.room || '', floor: req.query.room ? '' : req.query.floor || '' },
      total: Object.values(st).reduce((a, b) => a + b, 0), statuses: Object.fromEntries(STATUSES.map(s => [s, st[s] || 0])),
      openReports: open, highUrgency: high, awaitingInspection: awaiting,
      trend: days.map(d => ({ date: d, count: tr[d] || 0 })),
      maintenance: { updatesLast30Days: maint },
      inspections: { days: INSPECTION_DAYS, pass: ins.Pass || 0, fail: ins.Fail || 0 }
    });
  } catch (e) { next(e); }
});

// Reports raised vs. resolved over a chosen period, bucketed in Philippine time: today (24 hours of the calendar day), week (7 days), month (30 days), year (12 months)
const OFF = 8 * 36e5, RANGES = { today: { n: 24, unit: 'hour', fmt: '%Y-%m-%dT%H' }, week: { n: 7, unit: 'day', fmt: '%Y-%m-%d' }, month: { n: 30, unit: 'day', fmt: '%Y-%m-%d' }, year: { n: 12, unit: 'month', fmt: '%Y-%m' } };
const p2 = n => String(n).padStart(2, '0');
function buckets(range, now = Date.now()) {
  const { n, unit } = RANGES[range], local = new Date(now + OFF), y = local.getUTCFullYear(), mo = local.getUTCMonth(), d = local.getUTCDate();
  return Array.from({ length: n }, (_, i) => {
    const k = n - 1 - i;      // k periods ago
    const startLocal = unit === 'hour' ? Date.UTC(y, mo, d, i) :   // calendar day, 12 AM to 11 PM
       unit === 'day' ? Date.UTC(y, mo, d - k) : Date.UTC(y, mo - k, 1);
    const l = new Date(startLocal), key = unit === 'hour' ? `${l.getUTCFullYear()}-${p2(l.getUTCMonth() + 1)}-${p2(l.getUTCDate())}T${p2(l.getUTCHours())}` : unit === 'day' ? `${l.getUTCFullYear()}-${p2(l.getUTCMonth() + 1)}-${p2(l.getUTCDate())}` : `${l.getUTCFullYear()}-${p2(l.getUTCMonth() + 1)}`;
    const f = o => l.toLocaleString('en-US', { timeZone: 'UTC', ...o });
    const label = unit === 'hour' ? f({ hour: 'numeric' }) : range === 'week' ? f({ weekday: 'short' }) : unit === 'day' ? f({ day: 'numeric' }) : f({ month: 'short' });
    const title = unit === 'hour' ? f({ month: 'short', day: 'numeric', hour: 'numeric' }) : unit === 'day' ? f({ weekday: 'short', month: 'short', day: 'numeric' }) : f({ month: 'long', year: 'numeric' });
    return { key, label, title, start: new Date(startLocal - OFF) };
  });
}
router.get('/trend', async (req, res, next) => {
  try {
    const range = RANGES[req.query.range] ? req.query.range : 'week', { fmt } = RANGES[range], b = buckets(range), since = b[0].start;
    const inScope = hasScope(req.query) ? { equipmentId: { $in: await scopedEquipmentIds(req.query) } } : {};
    const group = field => [{ $match: { ...inScope, [field]: { $gte: since } } }, { $group: { _id: { $dateToString: { format: fmt, date: '$' + field, timezone: TZ } }, n: { $sum: 1 } } }];
    const [rep, resolved] = await Promise.all([Report.aggregate(group('reportDate')), Report.aggregate(group('resolvedAt'))]);
    const r1 = countBy(rep), r2 = countBy(resolved);
    const data = b.map(x => ({ key: x.key, label: x.label, title: x.title, reported: r1[x.key] || 0, resolved: r2[x.key] || 0 }));
    res.json({ range, buckets: data, totals: { reported: data.reduce((a, x) => a + x.reported, 0), resolved: data.reduce((a, x) => a + x.resolved, 0) } });
  } catch (e) { next(e); }
});
module.exports = router;
module.exports.buckets = buckets;   // the date bucketing, also usable on its own
