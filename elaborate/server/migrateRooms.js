// Non-destructive migration of records created before the 24-room structure existed.
// It only ADDS missing fields (floor, workstation, room dimensions); it never deletes records and never renames rooms or asset tags.
// Legacy rooms such as "Computer Lab 1" keep their name and appear in the Lab Map under "Other rooms".
//   npm run migrate:rooms             (dry run: reports what would change)
//   npm run migrate:rooms -- --apply  (writes the changes)
require('dotenv').config();
const mongoose = require('mongoose');
const { parseRoom } = require('./config/constants');
const APPLY = process.argv.includes('--apply');
(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/elaborate');
  const eqC = mongoose.connection.collection('equipment'), lyC = mongoose.connection.collection('layouts');
  const layouts = await lyC.find({}).toArray(), cols = Object.fromEntries(layouts.map(l => [l.room, l.seats || 1]));
  const todoL = layouts.filter(l => l.workstationCount == null || l.floor == null);
  const todoE = await eqC.find({ $or: [{ floor: { $exists: false } }, { workstation: { $exists: false } }] }).toArray();
  console.log(`${APPLY ? 'APPLYING' : 'DRY RUN'}: ${todoL.length} layout(s) and ${todoE.length} equipment record(s) need the new fields.`);
  for (const l of todoL) {
    const p = parseRoom(l.room), set = { floor: p ? p.floor : 0, roomNumber: p ? p.number : 0, workstationCount: l.workstationCount ?? (l.rows || 1) * (l.seats || 1) };
    console.log(` layout ${l.room}:`, set); if (APPLY) await lyC.updateOne({ _id: l._id }, { $set: set });
  }
  let n = 0;
  for (const e of todoE) {
    const p = parseRoom(e.room), ws = e.row > 0 && e.seat > 0 && cols[e.room] ? (e.row - 1) * cols[e.room] + e.seat : 0;
    if (n++ < 10) console.log(` equipment ${e.assetTag}: floor=${p ? p.floor : 0}, workstation=${ws}`);
    if (APPLY) await eqC.updateOne({ _id: e._id }, { $set: { floor: p ? p.floor : 0, workstation: ws } });
  }
  if (n > 10) console.log(` ... and ${n - 10} more`);
  console.log(APPLY ? 'Migration complete.' : 'Nothing was written. Re-run with --apply to migrate.');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
