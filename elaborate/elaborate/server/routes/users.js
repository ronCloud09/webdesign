const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
router.get('/technicians', auth(['admin', 'technician']), async (req, res, next) => {
  try { res.json(await User.find({ role: 'technician' }).sort('fullName').select('fullName')); } catch (e) { next(e); }
});
// Staff accounts (administrators and technicians) for the Admin > Users page
router.get('/staff', auth(['admin']), async (req, res, next) => {
  try { res.json(await User.find({ role: { $in: ['admin', 'technician'] } }).sort('role fullName').select('fullName email role createdAt')); } catch (e) { next(e); }
});
// Create a technician account (admin only). The role is fixed: this endpoint cannot create administrators.
router.post('/', auth(['admin']), async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim(), email = String(req.body.email || '').trim().toLowerCase(), password = String(req.body.password || '');
    if (!fullName) return res.status(400).json({ message: 'Full name is required' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    if (await User.findOne({ email })) return res.status(409).json({ message: 'An account with this email already exists' });
    const u = await User.create({ fullName, email, password: await bcrypt.hash(password, 10), role: 'technician' });
    res.status(201).json({ _id: u._id, fullName: u.fullName, email: u.email, role: u.role, createdAt: u.createdAt });
  } catch (e) { next(e); }
});
module.exports = router;
