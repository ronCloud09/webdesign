const { Schema, model } = require('mongoose');
module.exports = model('Inspection', new Schema({
  equipmentId: { type: Schema.Types.ObjectId, ref: 'Equipment', required: true, index: true },
  inspectorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{ label: String, result: { type: String, enum: ['Pass', 'Fail', 'Not Applicable'] } }],
  remarks: { type: String, default: '' },
  overall: { type: String, enum: ['Pass', 'Fail'], required: true },
  reportId: { type: Schema.Types.ObjectId, ref: 'Report', default: null }
}, { timestamps: { createdAt: true, updatedAt: false } }));
