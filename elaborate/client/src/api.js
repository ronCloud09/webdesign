const BASE = import.meta.env.VITE_API_URL || '/api';
export const qs = o => { const p = new URLSearchParams(); Object.entries(o || {}).forEach(([k, v]) => v !== '' && v != null && p.set(k, v)); const s = p.toString(); return s ? '?' + s : ''; };
export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {}, t = localStorage.getItem('token');
  if (t) headers.Authorization = 'Bearer ' + t;
  if (body) headers['Content-Type'] = 'application/json';
  const r = await fetch(BASE + path, { method, headers, body: form || (body && JSON.stringify(body)) });
  if (!r.ok) {
    if (r.status === 401 && t) window.dispatchEvent(new Event('auth:expired'));   // stale or expired session: the app returns to the login page
    throw new Error((await r.json().catch(() => ({}))).message || 'Request failed');
  }
  return r.json();
}
export async function download(path, name) {
  const r = await fetch(BASE + path, { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } });
  if (!r.ok) throw new Error('Export failed');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await r.blob()), download: name });
  a.click(); URL.revokeObjectURL(a.href);
}
export const slug = s => String(s).toLowerCase().replace(/\s+/g, '-');
export const fmt = d => (d ? new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' }) : '-');
export const fmtDT = d => (d ? new Date(d).toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-');
// Mirrors INSPECTION_DAYS in server/config/constants.js: a unit checked inside this window is already inspected, so the quick
// "start inspection" action is replaced by its result instead of offering the same check again straight away.
export const INSPECTION_DAYS = 30;
export const inspectedRecently = e => !!(e?.lastInspection && Date.now() - new Date(e.lastInspection).getTime() < INSPECTION_DAYS * 864e5);
export const CATEGORIES = ['Desktop PC', 'Monitor', 'Keyboard', 'Mouse', 'Printer', 'Projector', 'Router', 'Network Switch', 'Headset', 'UPS', 'Chair', 'Air Conditioner', 'Electric Fan', 'Other'];
export const STATUSES = ['Working', 'Needs Attention', 'Broken', 'Under Repair', 'Replaced'];
export const REPORT_STATUSES = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed'];
export const ISSUE_CATEGORIES = ['Broken', 'Needs Replacement', 'Malfunctioning', 'Missing', 'Other'];
export const URGENCY = ['Low', 'Medium', 'High'];
const NET = ['No internet connection', 'Unstable connection', 'Network port malfunction', 'Power issue'];
export const SYMPTOMS = {
  'Desktop PC': ['Not powering on', 'No display', 'Slow performance', 'Freezing', 'Unexpected shutdown'],
  Monitor: ['No display', 'Flickering', 'Damaged screen', 'Power issue'],
  Keyboard: ['Unresponsive keys', 'Missing keys', 'Connection issue'],
  Mouse: ['Not responding', 'Scroll wheel issue', 'Connection issue'],
  Router: NET, 'Network Switch': NET,
  Printer: ['Not printing', 'Paper jam', 'Not recognized by computer', 'Power issue'],
  Projector: ['No image', 'Image is blurry', 'Power issue', 'Overheating'],
  Headset: ['No sound', 'Microphone not working', 'Connection issue'],
  UPS: ['Not providing power', 'Alarm sounding', 'Battery issue'],
  Chair: ['Unstable', 'Height adjustment broken', 'Damaged'],
  'Air Conditioner': ['Not cooling', 'Noisy', 'Water leak', 'Power issue'],
  'Electric Fan': ['Not turning', 'Noisy or wobbling', 'Speed control issue', 'Loose mount']
};

// ---- Rooms and workstations ----
export const fanTag = (room, n) => `${room}-FAN${String(n).padStart(2, '0')}`;
export const pad2 = n => String(n).padStart(2, '0');
export const floorLabel = f => (f === 0 ? 'Other rooms' : `Floor ${f}`);
export const wsName = e => (e?.workstation ? `PC ${e.workstation}` : e?.name || '');           // visible name; repeats in every room
export const roomWs = e => (e?.workstation ? `${e.room}, PC ${e.workstation}` : e?.room || '');  // unambiguous label
// Placement of fixtures on the floor plan (Admin > Rooms). '' = the default position of that item.
export const ZONES = [['front-left', 'Front-left corner'], ['front-right', 'Front-right corner'], ['back-left', 'Back-left corner'], ['back-right', 'Back-right corner'], ['left-wall', 'Left wall'], ['left-wall-front', 'Left wall, facing the front door'], ['left-wall-back', 'Left wall, facing the back door'], ['right-wall', 'Right wall'], ['front-wall', 'Front wall'], ['back-wall', 'Back wall']];
export const PLACE_ITEMS = [['Air Conditioner 1', 'Air conditioner 1', 'Left wall, front'], ['Air Conditioner 2', 'Air conditioner 2', 'Left wall, back'], ['Projector', 'Projector', 'Beside the instructor desk'], ...[1, 2, 3, 4].map(n => [`Electric Fan ${n}`, `Electric fan ${n}`, 'Between the rows'])];
