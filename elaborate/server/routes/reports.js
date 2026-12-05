const router = require('express').Router();
const multer = require('multer'), path = require('path'), fs = require('fs');
const Report = require('../models/Report'), Maintenance = require('../models/Maintenance'), User = require('../models/User');
const { auth } = require('../middleware/auth');
const { STAFF, REPORT_STATUSES } = require('../config/constants');
const { paging, pageResult, reportQuery, populateReport, isId } = require('../services/queries');
const { createReport, syncStatus, fail } = require('../services/reports');
const UPLOAD_DIR = process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads');
try { fs.mkdirSync(UPLOAD_DIR, { recursive: true }); } catch (e) {}
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, f, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + path.extname(f.originalname).toLowerCase())
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(/^image\/(jpeg|png|webp|gif)$/.test(f.mimetype) ? null : new Error('Only image files are allowed'), /^image\//.test(f.mimetype))
});

router.get('/', auth(), async (req, res, next) => {
  try {
    const p = paging(req.query), f = await reportQuery(req.query, req.user);
    const [data, total] = await Promise.all([populateReport(Report.find(f).sort('-reportDate').skip(p.skip).limit(p.limit)), Report.countDocuments(f)]);
    res.json(pageResult(data, total, p));
  } catch (e) { next(e); }
});

router.post('/', auth(), upload.single('photo'), async (req, res, next) => {
  try { res.status(201).json(await createReport(req.user, req.body, req.file)); }
  catch (e) { if (req.file) fs.unlink(req.file.path, () => {}); next(e); }
});

// Admin and technician workflow (same roles as before)
router.patch('/:id', auth(STAFF), async (req, res, next) => {
  try {
    if (!isId(req.params.id)) throw fail('Report not found', 404);
    const r = await Report.findById(req.params.id);
    if (!r) throw fail('Report not found', 404);
    const { status, assignedTo, note, action, resolutionNotes } = req.body, entries = [], by = req.user.fullName;
    const isAdmin = req.user.role === 'admin', log = (s, n) => entries.push({ status: s, note: n, by });
    if (resolutionNotes !== undefined) r.resolutionNotes = String(resolutionNotes).trim();

    if (assignedTo !== undefined && String(assignedTo || '') !== String(r.assignedTo || '')) {
      if (!isAdmin && String(assignedTo) !== String(req.user._id)) throw fail('Technicians can only assign a report to themselves', 403);
      if (assignedTo) {
        const t = await User.findOne({ _id: assignedTo, role: 'technician' });
        if (!t) throw fail('Selected technician not found');
        r.assignedTo = t._id; if (r.status === 'Open') r.status = 'Assigned';
        log(r.status, 'Assigned to ' + t.fullName);
      } else { r.assignedTo = null; if (r.status === 'Assigned') r.status = 'Open'; log(r.status, 'Technician unassigned'); }
    }
    if (status && status !== r.status) {
      if (!REPORT_STATUSES.includes(status)) throw fail('Invalid status');
      const finishing = ['Resolved', 'Closed'].includes(status);
      if (finishing && r.resolutionNotes.length < 10) throw fail('Resolution notes (at least 10 characters) are required to resolve or close a report');
      if (status === 'Closed' && r.status !== 'Resolved') throw fail('A report must be Resolved before it is Closed');
      if (['Assigned', 'In Progress'].includes(status) && !r.assignedTo) {
        if (isAdmin) throw fail('Assign a technician first');
        r.assignedTo = req.user._id; log(r.status, 'Accepted by ' + by);
      }
      r.status = status;
      if (status === 'Resolved') r.resolvedAt = new Date();
      if (status === 'Closed') r.closedAt = new Date();
      if (!finishing) { r.resolvedAt = null; r.closedAt = null; }
      log(status, (finishing ? r.resolutionNotes : note) || `Status changed to ${status}`);
      if (status === 'Resolved') await Maintenance.create({ equipmentId: r.equipmentId, reportId: r._id, technicianId: req.user._id, kind: 'resolution', action: action || '', note: r.resolutionNotes });
    }
    if ((note || action) && !(status === 'Resolved')) {
      await Maintenance.create({ equipmentId: r.equipmentId, reportId: r._id, technicianId: req.user._id, kind: action ? 'repair' : 'progress', action: action || '', note: note || '' });
      log(r.status, 'Maintenance update: ' + [action, note].filter(Boolean).join(' - '));
    }
    if (!entries.length && resolutionNotes === undefined) throw fail('Nothing to update');
    r.history.push(...entries);
    await r.save();
    await syncStatus(r.equipmentId);
    res.json(await populateReport(Report.findById(r._id)));
  } catch (e) { next(e); }
});
module.exports = router;
