const { Schema, model } = require('mongoose');
const { CATEGORIES, STATUSES, parseRoom } = require('../config/constants');
const s = new Schema({
  assetTag: { type: String, required: true, unique: true, trim: true, uppercase: true }, // unique internal identifier, e.g. CCL102-PC01
  name: { type: String, required: true, trim: true },                                    // visible name, e.g. "PC 1" (repeats in every room)
  type: { type: String, required: true, enum: CATEGORIES }, // "category" in the UI; field name kept for compatibility
  brand: { type: String, trim: true, default: '' },
  model: { type: String, trim: true, default: '' },
  serialNumber: { type: String, trim: true, default: '' },
  room: { type: String, required: true, trim: true },       // Layout.room, e.g. CCL102 (legacy data may use older names)
  floor: { type: Number, min: 0, default: 0 },              // derived from the room name; 0 = legacy room
  workstation: { type: Number, min: 0, default: 0 },        // PC number within the room (1-35); 0 = shared / not at a workstation
  row: { type: Number, min: 0, default: 0 },                // 0 = not assigned to a workstation
  seat: { type: Number, min: 0, default: 0 },
  location: { type: String, default: '' },                  // derived label
  status: { type: String, enum: STATUSES, default: 'Working' },
  dateAdded: { type: Date, default: Date.now },
  lastInspection: { type: Date, default: null },
  lastReported: { type: Date, default: null },
  remarks: { type: String, trim: true, default: '' },
  archived: { type: Boolean, default: false },
  archivedAt: { type: Date, default: null }
}, { timestamps: true });
s.pre('validate', function () {
  const p = parseRoom(this.room);
  if (p) this.floor = p.floor;
  this.location = this.workstation ? `${this.room}, PC ${this.workstation}` : this.row && this.seat ? `${this.room}, Row ${this.row}, Seat ${this.seat}` : this.room;
});
['type', 'status', 'room', 'floor', 'row', 'archived', 'lastReported', 'lastInspection', 'dateAdded', 'name', 'brand', 'updatedAt'].forEach(k => s.index({ [k]: 1 }));
s.index({ room: 1, workstation: 1 });
// A room can only have one active Desktop PC per workstation number, so initialization can never create duplicate PCs.
s.index({ room: 1, workstation: 1 }, { unique: true, name: 'one_active_pc_per_workstation', partialFilterExpression: { type: 'Desktop PC', workstation: { $gt: 0 }, archived: false } });
module.exports = model('Equipment', s);
