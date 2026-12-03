import { useEffect, useMemo, useState } from 'react';
import { useApi, State, StatusBadge } from '../ui.jsx';
import { useAuth, isStaff } from '../auth.jsx';
import { useRoom, RoomSelector } from '../room.jsx';
import { STATUSES, slug, floorLabel } from '../api';
import FloorPlan, { buildStations } from '../components/FloorPlan.jsx';
import PcModal from '../components/PcModal.jsx';
import InspectModal from '../components/InspectModal.jsx';

export default function LabMap() {
  const { user } = useAuth(), staff = isStaff(user), R = useRoom();
  // The map always shows exactly one room: the shared selection, else the last room used, else the first configured room
  const room = R.room || R.lastRoom || R.rooms[0]?.room || '';
  useEffect(() => { if (!R.room && room) R.setRoom(room); }, [R.room, room, R.rooms.length]);
  const map = useApi(room ? `/layout/${encodeURIComponent(room)}/map` : null);
  const [sel, setSel] = useState(null), [problemsOnly, setProblemsOnly] = useState(false), [inspect, setInspect] = useState(null);
  useEffect(() => setSel(null), [room]);
  const d = map.data, summary = R.rooms.find(r => r.room === room);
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
      <section className="card" aria-label="Room selection"><RoomSelector /></section>
      <State loading={map.loading || (R.loading && !room)} error={map.error} empty={!room && !R.loading && 'No room layout is configured. An administrator can create rooms under Admin > Rooms.'}>
        {d && <>
          <div className="plan-bar">
            <div className="legend" aria-label="Status legend and counts">{STATUSES.map(s => <span key={s} className={'legend-item st-' + slug(s)}><StatusBadge status={s} icon /><b>{counts.c[s]}</b></span>)}{counts.missing > 0 && <span className="legend-item"><span className="badge">No record</span><b>{counts.missing}</b></span>}</div>
            <label className="check"><input type="checkbox" checked={problemsOnly} onChange={e => setProblemsOnly(e.target.checked)} /> Highlight workstations that need attention ({problems})</label>
          </div>
          <p className="muted small">Click any PC or wall fan on the plan to view its equipment{user?.role === 'admin' ? ' or enter new equipment' : ''}.</p>
          <section className="card plan-card" aria-label={`${room} floor plan`}><FloorPlan layout={d.layout} equipment={d.equipment} onSelect={setSel} problemsOnly={problemsOnly} /></section>
        </>}
      </State>
      {sel && d && <PcModal layout={d.layout} target={sel} equipment={d.equipment} issues={d.issues} staff={staff} onInspect={setInspect} onClose={() => setSel(null)} />}
      {inspect && <InspectModal equipment={inspect} onClose={() => setInspect(null)} />}
    </>
  );
}
