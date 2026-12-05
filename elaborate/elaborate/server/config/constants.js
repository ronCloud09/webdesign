const CATEGORIES = ['Desktop PC', 'Monitor', 'Keyboard', 'Mouse', 'Printer', 'Projector', 'Router', 'Network Switch', 'Headset', 'UPS', 'Chair', 'Air Conditioner', 'Electric Fan', 'Other'];
const STATUSES = ['Working', 'Needs Attention', 'Broken', 'Under Repair', 'Replaced'];
const REPORT_STATUSES = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed'];
const ACTIVE = ['Open', 'Assigned', 'In Progress'];
const ISSUE_CATEGORIES = ['Broken', 'Needs Replacement', 'Malfunctioning', 'Missing', 'Other'];
const URGENCY = ['Low', 'Medium', 'High'];
const STAFF = ['admin', 'technician'];
const INSPECTION_DAYS = 30;
const NET = ['Powers on', 'Indicator lights function', 'Network connections work', 'Cables are connected correctly'];
const CHECKLISTS = {
  'Desktop PC': ['Powers on successfully', 'Operating system starts properly', 'Monitor displays correctly', 'Keyboard works', 'Mouse works', 'Network connection works', 'Power cables are properly connected', 'No visible physical damage'],
  Monitor: ['Powers on', 'Displays correctly', 'No flickering', 'No visible screen damage', 'Cables are properly connected'],
  Keyboard: ['All keys function', 'No missing keys', 'Cable or wireless connection works', 'No visible damage'],
  Mouse: ['Cursor movement works', 'Left and right buttons work', 'Scroll wheel works', 'Cable or wireless connection works'],
  Printer: ['Powers on', 'Recognized by the connected computer', 'Paper feeds correctly', 'Printing works', 'No visible damage'],
  Router: NET, 'Network Switch': NET,
  Projector: ['Powers on', 'Image is clear and focused', 'Light source is working', 'Input connection works', 'Ventilation is not blocked'],
  Headset: ['Audio plays in both ears', 'Microphone works', 'Cable or wireless connection works', 'No visible damage'],
  UPS: ['Powers on', 'Battery indicator is normal', 'Provides output power', 'No warning alarm', 'No visible damage'],
  Chair: ['Seat is stable', 'Height adjustment works', 'Backrest is secure', 'Wheels move properly', 'No visible damage'],
  'Air Conditioner': ['Powers on', 'Cools the room', 'Airflow is normal', 'No unusual noise or leaks', 'Filter is clean'],
  'Electric Fan': ['Powers on', 'All speed settings work', 'Blades spin freely', 'No unusual noise or wobble', 'Wall mount is secure'],
  Other: ['Operates normally', 'Connections are secure', 'No visible damage', 'Functions as intended']
};

// ---- Room structure: 4 floors x 6 laboratories, each with 35 PCs (5 rows x 7 columns) ----
const FLOORS = [1, 2, 3, 4], ROOMS_PER_FLOOR = 6, PCS_PER_ROOM = 35, DEFAULT_ROWS = 5, DEFAULT_COLS = 7;
const pad = (n, w = 2) => String(n).padStart(w, '0');
const roomName = (floor, n) => `CCL${floor}${pad(n)}`;               // CCL + floor + two-digit room number
const parseRoom = name => { const m = /^CCL(\d)(\d{2})$/i.exec(String(name || '').trim()); return m ? { floor: Number(m[1]), number: Number(m[2]) } : null; };
const ROOM_NAMES = FLOORS.flatMap(f => Array.from({ length: ROOMS_PER_FLOOR }, (_, i) => roomName(f, i + 1)));
const pcTag = (room, n) => `${room}-PC${pad(n)}`;                      // unique internal asset tag, e.g. CCL102-PC01
// Shared equipment created for every room: [category, tag prefix, how many, name, brand, model]. Printers, routers, switches and UPS are not per-room:
// the main server, switches and UPS of all laboratories are located in CCL303. The 4 electric fans are created separately (see below).
// Every room has TWO air conditioners, both on the left wall facing the two doors (<room>-AC01 and <room>-AC02).
const SHARED_DEFAULTS = [['Projector', 'PRJ', 1, 'Projector', 'Epson', 'EB-X06'], ['Air Conditioner', 'AC', 2, 'Air Conditioner', 'Carrier', 'Split 2HP']];
// Every room has 4 electric fans (CCL102-FAN01 .. FAN04)
const FANS_PER_ROOM = 4, fanTag = (room, n) => `${room}-FAN${pad(n)}`;
// Where a fixture (air conditioner, projector, each electric fan) is drawn on the floor plan. 'front' / 'utility' / 'wall' are legacy values kept valid.
const SHARED_ZONES = ['front-left', 'front-right', 'back-left', 'back-right', 'left-wall', 'left-wall-front', 'left-wall-back', 'right-wall', 'front-wall', 'back-wall', 'front', 'utility', 'wall'];
module.exports = { pad, FLOORS, ROOMS_PER_FLOOR, PCS_PER_ROOM, FANS_PER_ROOM, fanTag, DEFAULT_ROWS, DEFAULT_COLS, roomName, parseRoom, ROOM_NAMES, pcTag, SHARED_DEFAULTS, SHARED_ZONES, CATEGORIES, STATUSES, REPORT_STATUSES, ACTIVE, ISSUE_CATEGORIES, URGENCY, STAFF, INSPECTION_DAYS, CHECKLISTS };
