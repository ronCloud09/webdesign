const { Schema, model } = require('mongoose');
module.exports = model('Maintenance', new Schema({
  equipmentId: { type: Schema.Types.ObjectId, ref: 'Equipment', required: true, index: true },
  reportId: { type: Schema.Types.ObjectId, ref: 'Report', index: true },
  technicianId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['progress', 'repair', 'resolution'], required: true },
  action: { type: String, default: '' },
  note: { type: String, default: '' }
}, { timestamps: { createdAt: true, updatedAt: false } }));
