require('dotenv').config();
const express = require('express'), cors = require('cors'), mongoose = require('mongoose'), path = require('path'), fs = require('fs');
const app = express();

// On Vercel (and other read-only hosts) the only writable directory is /tmp.
const isVercel = !!process.env.VERCEL;
const UPLOAD_DIR = isVercel ? '/tmp/uploads' : path.join(__dirname, 'uploads');
try { fs.mkdirSync(UPLOAD_DIR, { recursive: true }); } catch (e) {}

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));

// Cached MongoDB connection so serverless warm invocations reuse it.
let mongoPromise = null;
function connectMongo() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!mongoPromise) {
    mongoPromise = mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/elaborate')
      .then(() => { console.log('Mongo connected'); })
      .catch(e => { mongoPromise = null; throw e; });
  }
  return mongoPromise;
}
app.use(async (req, res, next) => {
  try { await connectMongo(); next(); }
  catch (e) { next(e); }
});

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
// Everything below needs a logged-in user (the web app shows the login page first)
const { auth } = require('./middleware/auth');
app.use('/api', auth());
app.use('/api/equipment', require('./routes/equipment'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/export', require('./routes/export'));
app.use('/api/inspections', require('./routes/inspections'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/layout', require('./routes/layout'));
app.use('/api/users', require('./routes/users'));
app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.name === 'ValidationError' || err.name === 'MulterError' || err.name === 'CastError' ? 400 : err.code === 11000 ? 409 : err.status || 500;
  res.status(status).json({ message: err.code === 11000 ? 'Duplicate value (asset tag, email, or an active PC already exists at that workstation)' : err.message });
});

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  connectMongo()
    .then(() => app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`)))
    .catch(e => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
}

module.exports = app;
module.exports.connectMongo = connectMongo;
module.exports.UPLOAD_DIR = UPLOAD_DIR;