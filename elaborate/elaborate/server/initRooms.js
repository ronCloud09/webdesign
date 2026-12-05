// SAFE initialization: creates the 24 CCL rooms (35 PC slots each) and their 4 wall fans if they do not exist yet.
// PCs are NOT created: equipment is entered by hand on the Lab Map. Use --with-equipment to also create PC 1-35 + shared equipment.
// Never deletes, resets or overwrites anything (users, reports, inspections, maintenance and existing equipment are untouched). Idempotent.
//   npm run init:rooms   (or)   npm run init:rooms -- --with-equipment
require('dotenv').config();
const mongoose = require('mongoose');
const Equipment = require('./models/Equipment');
const { initializeAllRooms } = require('./services/rooms');
(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/elaborate');
  await Equipment.syncIndexes().catch(e => console.warn('Index sync warning (existing data may conflict with the unique-PC index):', e.message));
  const t = await initializeAllRooms({ log: console.log, equipment: process.argv.includes('--with-equipment') });
  console.log(`\nDone: ${t.rooms} rooms checked (${t.roomsCreated} newly configured). Equipment: ${t.created} created, ${t.existing} already present, ${t.skipped} skipped.`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
