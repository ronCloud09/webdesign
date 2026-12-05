const { Schema, model } = require('mongoose');
const { parseRoom, SHARED_ZONES } = require('../config/constants');
// One document per laboratory. `rows` x `seats` (columns) is the default grid; `positions` and `sharedPlacements` are optional overrides
// so the floor plan can be customised later without changing the map code. Legacy documents (room/rows/seats only) remain valid.
const s = new Schema({
  room: { type: String, required: true, unique: true, trim: true },
  floor: { type: Number, min: 0, max: 9, default: 0 },          // 0 = not a numbered CCL room (legacy)
  roomNumber: { type: Number, min: 0, max: 99, default: 0 },
  rows: { type: Number, min: 1, max: 20, default: 5 },
  seats: { type: Number, min: 1, max: 20, default: 7 },          // columns per row (name kept for compatibility)
  workstationCount: { type: Number, min: 0, max: 400 },          // no default: legacy documents fall back to rows x seats
  positions: [{ _id: false, number: { type: Number, min: 1 }, row: { type: Number, min: 1 }, col: { type: Number, min: 1 } }],
  sharedPlacements: [{ _id: false, type: { type: String, trim: true }, zone: { type: String, enum: SHARED_ZONES } }]
}, { timestamps: true });
s.virtual('capacity').get(function () { return this.workstationCount || this.rows * this.seats; });
s.set('toJSON', { virtuals: true });
s.pre('validate', function () {
  const p = parseRoom(this.room);
  if (p) { this.floor = p.floor; this.roomNumber = p.number; }
  if (this.workstationCount == null) this.workstationCount = this.rows * this.seats;
  if (this.workstationCount > this.rows * this.seats) this.invalidate('workstationCount', `${this.workstationCount} workstations do not fit a ${this.rows} x ${this.seats} grid`);
});
s.index({ floor: 1, roomNumber: 1 });
module.exports = model('Layout', s);
