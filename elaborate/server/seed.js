// DESTRUCTIVE development / demonstration seed. It DELETES every collection (users, equipment, reports, inspections, maintenance, layouts, counters)
// and rebuilds demo data for the 24-room structure. It never runs automatically and refuses to run without an explicit confirmation:
//   npm run seed -- --yes            (or)   SEED_CONFIRM=RESET npm run seed
// To add the 24 rooms / 840 PCs to an existing database WITHOUT deleting anything, use:  npm run init:rooms
require('dotenv').config();
const mongoose = require('mongoose'), bcrypt = require('bcryptjs');
const User = require('./models/User');
const Equipment = require('./models/Equipment');
const Report = require('./models/Report');
const Maintenance = require('./models/Maintenance');
const Inspection = require('./models/Inspection');
const Layout = require('./models/Layout');
const Counter = require('./models/Counter');
const MODELS = [User, Equipment, Report, Maintenance, Inspection, Layout, Counter];
const { nextRef, syncStatus } = require('./services/reports');
const { initializeAllRooms } = require('./services/rooms');
const { CHECKLISTS } = require('./config/constants');
const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/elaborate';
(async () => {
  if (!process.argv.includes('--yes') && process.env.SEED_CONFIRM !== 'RESET') {
    console.error(`REFUSING TO RUN: this script deletes ALL data in ${URI.replace(/\/\/[^@]*@/, '//***@')}.\nRe-run with "npm run seed -- --yes" if that is what you want.\nTo add rooms and PCs without deleting anything use "npm run init:rooms".`);
    process.exit(1);
  }
  await mongoose.connect(URI);
  await Promise.all(MODELS.map(m => m.deleteMany()));
  await Equipment.syncIndexes(); // make sure the one-PC-per-workstation index exists
  const pw = bcrypt.hashSync('password123', 10);
  const [, tech, tech2, student] = await User.create([
    { fullName: 'Lab Administrator', email: 'admin@elaborate.test', password: pw, role: 'admin' },
    { fullName: 'IT Technician', email: 'tech@elaborate.test', password: pw, role: 'technician' },
    { fullName: 'Second Technician', email: 'tech2@elaborate.test', password: pw, role: 'technician' },
    { fullName: 'Juan Dela Cruz', email: 'student@elaborate.test', password: pw, role: 'student' }]);
  const t = await initializeAllRooms({ equipment: true });
  const by = async tag => Equipment.findOne({ assetTag: tag });
  const ago = n => new Date(Date.now() - n * 864e5), touched = new Set();
  const mk = async (tag, o) => { const e = await by(tag); touched.add(String(e._id)); return Report.create({ refNo: await nextRef(), equipmentId: e._id, reporterId: student._id, history: [{ status: 'Open', note: 'Report submitted', by: student.fullName }], ...o }); };
  await mk('CCL102-PC01', { issueCategory: 'Broken', issueType: 'No display', description: 'Screen stays black when the PC is on.', urgency: 'High', reportDate: ago(1) });
  await mk('CCL102-PC03', { issueCategory: 'Malfunctioning', issueType: 'Freezing', description: 'Freezes a few minutes after login.', urgency: 'Medium', reportDate: ago(1) });
  await mk('CCL102-PC03', { issueCategory: 'Malfunctioning', issueType: 'Slow performance', description: 'Very slow to open programs.', urgency: 'Low', reportDate: ago(3) });
  const done = await mk('CCL101-PC02', { issueCategory: 'Malfunctioning', issueType: 'Unexpected shutdown', description: 'Shuts down randomly during class.', urgency: 'Low', reportDate: ago(2), status: 'Resolved', assignedTo: tech._id, resolvedAt: ago(1), resolutionNotes: 'Replaced the power supply cable.' });
  await Maintenance.create({ equipmentId: done.equipmentId, reportId: done._id, technicianId: tech._id, kind: 'resolution', note: 'Replaced the power supply cable.' });
  const prog = await mk('CCL205-PC10', { issueCategory: 'Malfunctioning', issueType: 'Not powering on', description: 'Does not power on at all.', urgency: 'Medium', reportDate: ago(4), status: 'In Progress', assignedTo: tech2._id });
  await Maintenance.create({ equipmentId: prog.equipmentId, reportId: prog._id, technicianId: tech2._id, kind: 'progress', note: 'Waiting for replacement power supply.' });
  for (const tag of ['CCL101-PC01', 'CCL101-PC03', 'CCL102-PC02']) {
    const e = await by(tag);
    await Inspection.create({ equipmentId: e._id, inspectorId: tech._id, items: CHECKLISTS['Desktop PC'].map(label => ({ label, result: 'Pass' })), overall: 'Pass', remarks: 'Routine check.' });
    await Equipment.updateOne({ _id: e._id }, { lastInspection: ago(5) });
  }
  const prn = await by('CCL102-PRJ01');
  const fi = await Inspection.create({ equipmentId: prn._id, inspectorId: tech._id, overall: 'Fail', remarks: 'Image is blurry.', items: CHECKLISTS.Projector.map((label, k) => ({ label, result: k === 1 ? 'Fail' : 'Pass' })) });
  await Equipment.updateOne({ _id: prn._id }, { lastInspection: fi.createdAt, status: 'Needs Attention' });
  for (const id of touched) await syncStatus(id);
  console.log(`Seeded ${t.rooms} rooms, ${t.created} equipment records (840 PCs + shared equipment), 4 users, sample reports and inspections.\nLogins (password: password123): admin@ | tech@ | tech2@ | student@elaborate.test`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
