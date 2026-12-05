// Pure geometry for the laboratory floor plan (no React). Front of the room (instructor desk, projector) is at the top.
// The room is drawn LANDSCAPE and follows the real laboratory: a long table down the LEFT wall (PC 1-7), the pair of MIDDLE tables
// (PC 8-14 and PC 15-21), a long table down the RIGHT wall (PC 22-28) and the BACK table along the bottom (PC 29-35).
export const W = 900, H = 680, PC_W = 66, PC_H = 50, STATION_COUNT = 35;
const col = (x, row) => Array.from({ length: 7 }, (_, i) => ({ n: (row - 1) * 7 + i + 1, row, x, y: 106 + i * 68 }));
const line = (y, row) => Array.from({ length: 7 }, (_, i) => ({ n: (row - 1) * 7 + i + 1, row, x: 141 + i * 92, y }));
export const PC_SLOTS = [...col(44, 1), ...col(375, 2), ...col(479, 3), ...col(794, 4), ...line(592, 5)];
export const ROW_LABELS = [{ t: 'Row 1', x: 44, y: 90 }, { t: 'Row 2', x: 375, y: 90 }, { t: 'Row 3', x: 479, y: 90 }, { t: 'Row 4', x: 794, y: 90 }, { t: 'Row 5', x: 141, y: 584 }];
export const DESK = { x: 380, y: 18, w: 180, h: 42 };                       // instructor desk, at the front of the room

// The tables the workstations stand on. One row of PCs per table, in the order they are numbered.
export const TABLES = [
  { x: 40, y: 96, w: 74, h: 480 },      // row 1: long table along the left wall
  { x: 371, y: 96, w: 74, h: 480 },     // row 2: first of the middle pair
  { x: 475, y: 96, w: 74, h: 480 },     // row 3: second of the middle pair
  { x: 790, y: 96, w: 74, h: 480 },     // row 4: long table along the right wall
  { x: 130, y: 590, w: 640, h: 52 }     // row 5: the back table
];

// Places on the wall / in the corners where the admin can put a fixture. o: 'sq' (corner square), 'v' / 'h' (thin strip along a wall)
export const ZONE_BOX = {
  'front-left': { x: 12, y: 12, w: 50, h: 50, o: 'sq', dx: 56, dy: 0 }, 'front-right': { x: 838, y: 12, w: 50, h: 50, o: 'sq', dx: -56, dy: 0 },
  'back-left': { x: 12, y: 618, w: 50, h: 50, o: 'sq', dx: 56, dy: 0 }, 'back-right': { x: 838, y: 618, w: 50, h: 50, o: 'sq', dx: -56, dy: 0 },
  'left-wall': { x: 12, y: 300, w: 24, h: 80, o: 'v', dx: 0, dy: 86 }, 'right-wall': { x: 866, y: 300, w: 22, h: 80, o: 'v', dx: 0, dy: 86 },
  // the two air conditioners hang on the left wall, one facing each of the two doors
  'left-wall-front': { x: 12, y: 36, w: 24, h: 80, o: 'v', dx: 0, dy: 92 }, 'left-wall-back': { x: 12, y: 556, w: 24, h: 80, o: 'v', dx: 0, dy: 92 },
  'front-wall': { x: 405, y: 12, w: 80, h: 22, o: 'h', dx: 84, dy: 0 }, 'back-wall': { x: 405, y: 646, w: 80, h: 22, o: 'h', dx: 84, dy: 0 }
};
const FAN = (n, x, y) => ({ id: 'fan' + n, placeKey: `Electric Fan ${n}`, type: 'Electric Fan', n, label: `Fan ${n}`, title: `Electric fan ${n}`, spot: { x, y, w: 56, h: 56, o: 'sq' } });
// The four electric fans stand in the walkways between the tables
const AC = (n, zone) => ({ id: 'ac' + n, placeKey: `Air Conditioner ${n}`, type: 'Air Conditioner', n, label: `AC ${n}`, title: `Air conditioner ${n}`, zone });
// Every room has two air conditioners, both on the left wall: one facing each of the two doors
export const ITEMS = [
  AC(1, 'left-wall-front'), AC(2, 'left-wall-back'),
  { id: 'projector', placeKey: 'Projector', type: 'Projector', label: 'Projector', title: 'Projector', spot: { x: 690, y: 22, w: 88, h: 40, o: 'h' } },
  FAN(1, 210, 200), FAN(2, 630, 200), FAN(3, 210, 450), FAN(4, 630, 450)
];

// Resolves where every fixture is drawn. `placements` is Layout.sharedPlacements: [{ type: 'Electric Fan 2', zone: 'back-left' }, ...].
// Unknown / empty / legacy zones fall back to the item's default position. Several items in one zone are lined up along that wall.
export function placeItems(placements = []) {
  const zoneOf = it => { const z = (placements || []).find(p => p.type === it.placeKey)?.zone; return ZONE_BOX[z] ? z : it.zone || null; };
  const count = {}, seen = {};
  ITEMS.forEach(it => { const z = zoneOf(it); if (z) count[z] = (count[z] || 0) + 1; });
  return ITEMS.map(it => {
    const z = zoneOf(it);
    if (!z) return { ...it, shape: it.spot, zoneName: '' };
    const b = ZONE_BOX[z], k = (seen[z] = (seen[z] ?? -1) + 1), c = count[z], center = b.dx ? ((c - 1) * b.dx) / 2 : 0, centerY = b.dy ? ((c - 1) * b.dy) / 2 : 0;
    // corners start at the corner and line up inwards; wall strips are centred as a group
    const sx = b.o === 'sq' ? 0 : center, sy = b.o === 'sq' ? 0 : centerY;
    return { ...it, shape: { ...b, x: b.x + k * b.dx - sx, y: b.y + k * b.dy - sy }, zoneName: z };
  });
}
