import { useEffect, useMemo, useState } from 'react';
import { useApi, State, StatusBadge } from '../ui.jsx';
import { useAuth, isStaff } from '../auth.jsx';
import { useRoom, RoomSelector } from '../room.jsx';
import { STATUSES, slug, floorLabel } from '../api';
import FloorPlan, { buildStations } from '../components/FloorPlan.jsx';
import PcModal from '../components/PcModal.jsx';
import InspectModal from '../components/InspectModal.jsx';
import './LabMap.css';

export default function LabMap() {
  const { user } = useAuth(), staff = isStaff(user), R = useRoom();
  // The map always shows exactly one room: the shared selection, else the last room used, else the first configured room
  const room = R.room || R.lastRoom || R.rooms[0]?.room || '';
  useEffect(() => { if (!R.room && room) R.setRoom(room); }, [R.room, room, R.rooms.length]);
  const map = useApi(room ? `/layout/${encodeURIComponent(room)}/map` : null);
  // Changing room or floor loads a new plan. The previous one stays on screen (dimmed) until it arrives, so the page never
  // collapses to "Loading…" and back — that collapse was what made the whole view jump while switching.
  const [lastPlan, setLastPlan] = useState(null);
  useEffect(() => { if (map.data) setLastPlan(map.data); }, [map.data]);
  const d = map.data || lastPlan, switching = !map.data && !!map.loading;
  const [sel, setSel] = useState(null), [problemsOnly, setProblemsOnly] = useState(false), [inspect, setInspect] = useState(null);
  useEffect(() => setSel(null), [room]);
  const summary = R.rooms.find(r => r.room === room);
  const counts = useMemo(() => {
    if (!d) return null;
    const { stations } = buildStations(d.equipment), c = Object.fromEntries(STATUSES.map(s => [s, 0]));
    stations.forEach(s => { if (s.status) c[s.status]++; });
    return { c, missing: stations.filter(s => !s.status).length, n: stations.length };
  }, [d]);
  const problems = counts ? counts.c['Needs Attention'] + counts.c.Broken + counts.c['Under Repair'] : 0;
  return (
    <>
      <div className="page-head"><div><h1>Lab Map</h1><p className="muted crumbs">{summary ? floorLabel(summary.floor) : ''}{room && <> / <b>{room}</b></>}</p></div></div>
      {/* The plan is the page: it takes the whole content area, with room selection and the status key in a rail beside it */}
      <div className="map-wrap">
        {/* The plan area keeps its height between rooms, so the page does not jump while the next room loads */}
        <div className="plan-stage">
          <State loading={(map.loading || (R.loading && !room)) && !d} error={map.error} empty={!room && !R.loading && 'No room layout is configured. An administrator can create rooms under Admin > Rooms.'}>
            {d && <section className={'card plan-card' + (switching ? ' is-loading' : '')} aria-busy={switching || undefined} aria-label={`${d.layout.room} floor plan`}><FloorPlan layout={d.layout} equipment={d.equipment} onSelect={setSel} problemsOnly={problemsOnly} /></section>}
          </State>
        </div>
        <aside className="map-rail" aria-label="Room and map controls">
          <section className="card" aria-label="Room selection"><RoomSelector /></section>
          {d && <section className="card"><h2>Room status</h2>
            <div className="legend" aria-label="Status legend and counts">{STATUSES.map(s => <span key={s} className={'legend-item st-' + slug(s)}><StatusBadge status={s} icon /><b>{counts.c[s]}</b></span>)}{counts.missing > 0 && <span className="legend-item"><span className="badge">No record</span><b>{counts.missing}</b></span>}</div>
            <label className="check map-filter"><input type="checkbox" checked={problemsOnly} onChange={e => setProblemsOnly(e.target.checked)} /><span>Highlight workstations that need attention ({problems})</span></label>
          </section>}
        </aside>
      </div>
      {sel && d && <PcModal layout={d.layout} target={sel} equipment={d.equipment} issues={d.issues} staff={staff} onInspect={setInspect} onClose={() => setSel(null)} />}
      {inspect && <InspectModal equipment={inspect} onClose={() => setInspect(null)} />}
    </>
  );
}
