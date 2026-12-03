// Like auth(), but anonymous requests continue with req.user = null. Used by public endpoints that show a little more to logged-in users.
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { SECRET } = require('./auth');
module.exports = async (req, res, next) => {
  req.user = null;
  try {
    const token = (req.headers.authorization || '').split(' ')[1];
    if (token) req.user = await User.findById(jwt.verify(token, SECRET).id).select('-password');
  } catch { /* invalid token: treat as anonymous */ }
  next();
};
