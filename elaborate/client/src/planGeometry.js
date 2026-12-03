// Pure geometry for the laboratory floor plan (no React). Front of the room (instructor desk, projector) is at the top.
//   Row 1: column along the LEFT wall      | walkway |  Rows 2 and 3: two horizontal rows, row 3 behind row 2  | walkway |  Row 4: column along the RIGHT wall
//   Row 5: horizontal row along the BACK wall.   7 PCs per row = 35 PCs (PC 1-7 is row 1, PC 8-14 row 2, ... PC 29-35 row 5).
export const W = 1090, H = 812, PC_W = 80, PC_H = 62, STATION_COUNT = 35;
const col = (x, row) => Array.from({ length: 7 }, (_, i) => ({ n: (row - 1) * 7 + i + 1, row, x, y: 170 + i * 72 }));
const line = (y, row) => Array.from({ length: 7 }, (_, i) => ({ n: (row - 1) * 7 + i + 1, row, x: 228 + i * 90, y }));
export const PC_SLOTS = [...col(48, 1), ...line(262, 2), ...line(344, 3), ...col(948, 4), ...line(700, 5)];
export const ROW_LABELS = [{ t: 'Row 1', x: 48, y: 158 }, { t: 'Row 2', x: 228, y: 254 }, { t: 'Row 3', x: 228, y: 336 }, { t: 'Row 4', x: 948, y: 158 }, { t: 'Row 5', x: 228, y: 692 }];
export const DESK = { x: 468, y: 165, w: 140, h: 50 };                       // instructor desk, just ahead of rows 2 and 3

// Places on the wall / in the corners where the admin can put a fixture. o: 'sq' (corner square), 'v' / 'h' (thin strip along a wall)
export const ZONE_BOX = {
  'front-left': { x: 14, y: 14, w: 60, h: 60, o: 'sq', dx: 66, dy: 0 }, 'front-right': { x: 1016, y: 14, w: 60, h: 60, o: 'sq', dx: -66, dy: 0 },
  'back-left': { x: 14, y: 738, w: 60, h: 60, o: 'sq', dx: 66, dy: 0 }, 'back-right': { x: 1016, y: 738, w: 60, h: 60, o: 'sq', dx: -66, dy: 0 },
  'left-wall': { x: 14, y: 360, w: 28, h: 90, o: 'v', dx: 0, dy: 98 }, 'right-wall': { x: 1048, y: 360, w: 28, h: 90, o: 'v', dx: 0, dy: 98 },
  'front-wall': { x: 495, y: 14, w: 90, h: 28, o: 'h', dx: 98, dy: 0 }, 'back-wall': { x: 495, y: 772, w: 90, h: 28, o: 'h', dx: 98, dy: 0 }
};
const FAN = (n, x, y) => ({ id: 'fan' + n, placeKey: `Electric Fan ${n}`, type: 'Electric Fan', n, label: `Fan ${n}`, title: `Electric fan ${n}`, spot: { x, y, w: 56, h: 56, o: 'sq' } });
// The four electric fans stand in the walkways between the rows, at the corners of a rectangle
export const ITEMS = [
  { id: 'ac', placeKey: 'Air Conditioner', type: 'Air Conditioner', label: 'AC', title: 'Air conditioner', zone: 'left-wall' },
  { id: 'projector', placeKey: 'Projector', type: 'Projector', label: 'Projector', title: 'Projector', spot: { x: 640, y: 166, w: 96, h: 48, o: 'h' } },
  FAN(1, 150, 274), FAN(2, 872, 274), FAN(3, 150, 514), FAN(4, 872, 514)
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
