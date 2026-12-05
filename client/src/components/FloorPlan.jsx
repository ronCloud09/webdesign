import { useMemo } from 'react';
import { slug } from '../api';
import { W, H, PC_W, PC_H, PC_SLOTS, ROW_LABELS, DESK, TABLES, ITEMS, STATION_COUNT, placeItems } from '../planGeometry.js';

// Simple top-down plan of one laboratory, drawn landscape like the real room: long tables down the left and right walls, the pair of
// tables in the middle and the back table. Every room has 35 PCs in 5 rows (see planGeometry.js). Fixtures (air conditioner, projector,
// 4 electric fans) follow the placements chosen in Admin > Rooms. Clicking a PC or a fixture opens it so equipment can be reviewed or entered.
export const RANK = { Broken: 4, 'Under Repair': 3, 'Needs Attention': 2, Working: 1, Replaced: 0 };
export const worst = items => items.reduce((w, e) => (RANK[e.status] > RANK[w] ? e.status : w), items[0]?.status || 'Working');
export { STATION_COUNT };
const byTag = (a, b) => a.assetTag.localeCompare(b.assetTag);

// The equipment record behind a fixture: first air conditioner / projector, or the n-th electric fan (by asset tag)
export const unitRecord = (equipment, item) => { const l = equipment.filter(e => e.type === item.type).sort(byTag); return l[item.n ? item.n - 1 : 0] || null; };

export function buildStations(equipment) {
  const byWs = {};
  equipment.forEach(e => { if (e.workstation > 0) (byWs[e.workstation] ||= []).push(e); });
  const stations = Array.from({ length: STATION_COUNT }, (_, i) => {
    const n = i + 1, items = byWs[n] || [], main = items.find(e => e.type === 'Desktop PC') || items[0] || null;
    return { n, items, main, status: items.length ? worst(items) : null };
  });
  return { stations, units: ITEMS.map(it => ({ item: it, rec: unitRecord(equipment, it) })) };
}

const MARK = { Working: '✓', 'Needs Attention': '!', Broken: '×', 'Under Repair': 'R', Replaced: '–' };
const key = fn => e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
const isBad = s => s && s !== 'Working' && s !== 'Replaced';

function Station({ s, st, onOpen, dim }) {
  const open = () => onOpen({ kind: 'pc', n: s.n });
  return (
    <g className={`pc ${st.status ? 'st-' + slug(st.status) : 'empty'}${dim && !isBad(st.status) ? ' dim' : ''}`} transform={`translate(${s.x} ${s.y})`} role="button" tabIndex={0}
      aria-label={`PC ${s.n}, row ${s.row}${st.main ? `, ${st.main.assetTag}, status ${st.status}` : ', no equipment recorded'}. Open`} onClick={open} onKeyDown={key(open)}>
      <title>{`PC ${s.n}: ${st.status || 'no equipment recorded'}`}</title>
      <rect className="pc-bg" width={PC_W} height={PC_H} rx="6" />
      <g className="pc-line" transform="translate(11 11)"><rect width="20" height="13" rx="2" /><path d="M10 13v4M5 17h10" /></g>
      <text className="pc-label" x={PC_W / 2} y={PC_H - 10} textAnchor="middle">PC {s.n}</text>
      {st.status && <g className="pc-mark" transform={`translate(${PC_W - 13} 13)`}><circle r="8" /><text textAnchor="middle" y="4">{MARK[st.status]}</text></g>}
    </g>
  );
}

const FanGlyph = () => <g className="pc-line"><circle r="3" className="fan-hub" />{[0, 90, 180, 270].map(a => <path key={a} className="fan-blade" transform={`rotate(${a + 25})`} d="M0 -4 C-8 -8 -7 -17 0 -17 C7 -17 6 -8 0 -4Z" />)}</g>;

function Unit({ u, onOpen, dim }) {
  const { item, rec } = u, sh = item.shape, st = rec?.status || null, open = () => onOpen({ kind: 'unit', id: item.id }), cx = sh.w / 2, cy = sh.h / 2;
  return (
    <g className={`pc unit ${st ? 'st-' + slug(st) : 'empty'}${dim && !isBad(st) ? ' dim' : ''}`} transform={`translate(${sh.x} ${sh.y})`} role="button" tabIndex={0}
      aria-label={`${item.title}${rec ? `, ${rec.assetTag}, status ${st}` : ', no equipment recorded'}. Open`} onClick={open} onKeyDown={key(open)}>
      <title>{`${item.title}: ${st || 'no equipment recorded'}`}</title>
      <rect className="pc-bg" width={sh.w} height={sh.h} rx="6" />
      {sh.o === 'sq' && <>{item.type === 'Electric Fan' ? <g transform={`translate(${cx} 22)`}><FanGlyph /></g> : <g className="pc-line" transform={`translate(${cx - 11} 8)`}><rect width="22" height="12" rx="2" /></g>}
        <text className="pc-label sm" x={cx} y={sh.h - 8} textAnchor="middle">{item.label}</text></>}
      {sh.o === 'h' && <text className="pc-label sm" x={cx} y={cy + 5} textAnchor="middle">{item.label}</text>}
      {sh.o === 'v' && <text className="pc-label sm" transform={`translate(${cx + 5} ${cy}) rotate(-90)`} textAnchor="middle">{item.label}</text>}
    </g>
  );
}

// Door in the right wall: gap, leaf and swing arc
const Door = ({ y }) => <g className="plan-furn" aria-hidden="true"><rect className="door-gap" x={W - 20} y={y} width="14" height="60" /><path d={`M${W - 14} ${y} L${W - 78} ${y}`} /><path d={`M${W - 78} ${y} A64 64 0 0 0 ${W - 14} ${y + 64}`} strokeDasharray="4 4" /></g>;

export default function FloorPlan({ layout, equipment, onSelect, problemsOnly }) {
  const { stations, units } = useMemo(() => buildStations(equipment), [equipment]);
  const placed = useMemo(() => placeItems(layout.sharedPlacements), [layout.sharedPlacements]);
  const byN = Object.fromEntries(stations.map(s => [s.n, s])), recOf = Object.fromEntries(units.map(u => [u.item.id, u.rec]));
  return (
    <svg className="plan-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Floor plan of ${layout.room}: 35 workstations on a long left table, two middle tables, a long right table and the back table, plus the instructor desk, projector, the two air conditioners on the left wall and 4 electric fans. Select one to view or add its equipment.`}>
      <rect className="plan-wall" x="8" y="8" width={W - 16} height={H - 16} rx="8" />
      <g className="plan-tables" aria-hidden="true">{TABLES.map((t, i) => <rect key={i} className="plan-table" x={t.x} y={t.y} width={t.w} height={t.h} rx="6" />)}</g>
      <Door y={26} /><Door y={592} />
      <g className="plan-furn" aria-hidden="true">
        <rect x={DESK.x} y={DESK.y} width={DESK.w} height={DESK.h} rx="4" /><text className="plan-note" x={DESK.x + DESK.w / 2} y={DESK.y + DESK.h / 2 + 5} textAnchor="middle">Instructor desk</text>
        {ROW_LABELS.map(r => <text key={r.t} className="plan-note" x={r.x} y={r.y}>{r.t}</text>)}
        <text className="plan-note" x="130" y="64">Front of the room is at the top</text>
      </g>
      {PC_SLOTS.map(s => <Station key={s.n} s={s} st={byN[s.n]} onOpen={onSelect} dim={problemsOnly} />)}
      {placed.map(it => <Unit key={it.id} u={{ item: it, rec: recOf[it.id] }} onOpen={onSelect} dim={problemsOnly} />)}
    </svg>
  );
}
