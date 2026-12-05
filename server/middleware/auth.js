const jwt = require('jsonwebtoken');
const User = require('../models/User');
const SECRET = process.env.JWT_SECRET || 'dev-secret';
const auth = (roles = []) => async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Please log in first' });
    const user = await User.findById(jwt.verify(token, SECRET).id).select('-password');
    if (!user) return res.status(401).json({ message: 'Invalid user' });
    if (roles.length && !roles.includes(user.role)) return res.status(403).json({ message: 'You are not allowed to do this' });
    req.user = user; next();
  } catch { res.status(401).json({ message: 'Invalid or expired session' }); }
};
module.exports = { auth, SECRET };
