const router = require('express').Router();
const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth, SECRET } = require('../middleware/auth');
const sign = u => ({
  token: jwt.sign({ id: u._id }, SECRET, { expiresIn: '7d' }),
  user: { _id: u._id, fullName: u.fullName, email: u.email, role: u.role }
});
router.post('/register', async (req, res, next) => {
  try {
    const { fullName, email, password } = req.body;
    if (!fullName || !email || !password || password.length < 6) return res.status(400).json({ message: 'Name, email and a password of 6+ characters are required' });
    const u = await User.create({ fullName, email, password: await bcrypt.hash(password, 10), role: 'student' }); // public sign-up is student only
    res.status(201).json(sign(u));
  } catch (e) { next(e); }
});
router.post('/login', async (req, res, next) => {
  try {
    const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
    if (!u || !(await bcrypt.compare(req.body.password || '', u.password))) return res.status(401).json({ message: 'Incorrect email or password' });
    res.json(sign(u));
  } catch (e) { next(e); }
});
router.get('/me', auth(), (req, res) => res.json(req.user));
module.exports = router;
