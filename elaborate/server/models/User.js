const { Schema, model } = require('mongoose');
module.exports = model('User', new Schema({
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['student', 'admin', 'technician'], default: 'student' },
  createdAt: { type: Date, default: Date.now }
}));
