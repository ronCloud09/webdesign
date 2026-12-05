const { Schema, model } = require('mongoose');
const { REPORT_STATUSES, ISSUE_CATEGORIES, URGENCY } = require('../config/constants');
const s = new Schema({
  refNo: { type: String, unique: true, sparse: true },
  equipmentId: { type: Schema.Types.ObjectId, ref: 'Equipment', required: true },
  issueCategory: { type: String, enum: ISSUE_CATEGORIES, default: 'Other' },
  issueType: { type: String, required: true, trim: true }, // specific symptom
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  urgency: { type: String, enum: URGENCY, default: 'Medium' },
  reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  photoUrl: { type: String, default: '' },
  reportDate: { type: Date, default: Date.now },
  resolutionNotes: { type: String, default: '' },
  status: { type: String, enum: REPORT_STATUSES, default: 'Open' },
  resolvedAt: { type: Date, default: null },
  closedAt: { type: Date, default: null },
  history: [{ status: String, note: String, by: String, at: { type: Date, default: Date.now } }] // subdocuments get a stable _id
});
['equipmentId', 'status', 'urgency', 'reportDate', 'assignedTo', 'reporterId'].forEach(k => s.index({ [k]: 1 }));
module.exports = model('Report', s);
