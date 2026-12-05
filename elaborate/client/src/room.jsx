import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useApi } from './ui.jsx';
import { floorLabel } from './api';

// The selected floor / room is shared by Lab Map, Equipment, Reports and the Admin equipment list, and remembered between visits.
// (The dashboard stays system-wide; its figures are never scoped to a room.)
// floor === null and room === '' means "all laboratories".
const RoomCtx = createContext(null);
export const useRoom = () => useContext(RoomCtx);
const KEY = 'lab.scope';
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return { floor: s.floor ?? null, room: s.room || '', lastRoom: s.lastRoom || '' }; } catch { /* ignore */ } return { floor: null, room: '', lastRoom: '' }; };

export function RoomProvider({ children }) {
  // Only the numbered CCL laboratories are offered: leftovers such as "CL101" or "Computer Lab 1" are not rooms of the building
  const [st, setSt] = useState(load), sum = useApi('/layout/rooms/summary'), rooms = useMemo(() => (sum.data || []).filter(r => r.floor > 0 && /^CCL\d{3}$/i.test(String(r.room || '').trim())), [sum.data]);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* ignore */ } }, [st]);
  // Forget a remembered room that no longer exists
  useEffect(() => { if (!sum.data) return; setSt(s => ({ floor: s.floor === 0 || (s.floor !== null && !rooms.some(r => r.floor === s.floor)) ? null : s.floor, room: rooms.some(r => r.room === s.room) ? s.room : '', lastRoom: rooms.some(r => r.room === s.lastRoom) ? s.lastRoom : '' })); }, [sum.data]);
  const floors = useMemo(() => [...new Set(rooms.map(r => r.floor))].sort((a, b) => (a || 99) - (b || 99)), [rooms]);
  const setRoom = useCallback(room => setSt(s => { const r = rooms.find(x => x.room === room); return r ? { floor: r.floor, room, lastRoom: room } : { ...s, room: '' }; }), [rooms]);
  const setFloor = useCallback(floor => setSt(s => ({ ...s, floor, room: '' })), []);
  const clear = useCallback(() => setSt(s => ({ ...s, floor: null, room: '' })), []);
  const params = st.room ? { room: st.room } : st.floor !== null ? { floor: st.floor } : {};
  const label = st.room ? st.room : st.floor !== null ? floorLabel(st.floor) : 'All laboratories';
  const value = { ...st, rooms, floors, loading: sum.loading, error: sum.error, setRoom, setFloor, clear, params, label };
  return <RoomCtx.Provider value={value}>{children}</RoomCtx.Provider>;
}

const attentionText = n => (n ? `${n} need${n === 1 ? 's' : ''} attention` : 'No open problems');

// Floor tabs + room buttons. allowAll: used on pages that can show every room (Equipment, Reports, Dashboard).
// Without allowAll (Lab Map) one room is always selected.
export function RoomSelector({ allowAll = false, room: roomProp }) {
  const R = useRoom(), selected = roomProp ?? R.room;
  const cur = R.rooms.find(r => r.room === selected), floor = R.floor !== null ? R.floor : cur ? cur.floor : allowAll ? null : R.floors[0] ?? null;
  const onFloor = floor === null ? [] : R.rooms.filter(r => r.floor === floor);
  const pickFloor = f => {
    if (allowAll) return R.setFloor(f);
    const same = cur && R.rooms.find(r => r.floor === f && r.roomNumber === cur.roomNumber);   // keep the same room number when changing floor
    R.setRoom((same || R.rooms.find(r => r.floor === f))?.room);
  };
  if (R.error) return <p className="state error" role="alert">Could not load rooms: {R.error}</p>;
  if (!R.rooms.length) return <p className="notice">{R.loading ? 'Loading rooms…' : 'No rooms are configured yet. An administrator can create them under Admin > Rooms.'}</p>;
  return (
    <div className="roomsel">
      <div className="roomsel-row">
        <span className="roomsel-label" id="fl-label">Floor</span>
        <div className="seg" role="group" aria-labelledby="fl-label">
          {allowAll && <button className="seg-btn" aria-pressed={floor === null} onClick={R.clear}>All floors</button>}
          {R.floors.map(f => <button key={f} className="seg-btn" aria-pressed={floor === f} onClick={() => pickFloor(f)}>Floor {f}</button>)}
        </div>
      </div>
      {floor !== null && <div className="roomsel-row">
        <span className="roomsel-label" id="rm-label">Laboratory</span>
        <div className="chips" role="group" aria-labelledby="rm-label">
          {allowAll && <button className="chip" aria-pressed={!selected} onClick={() => R.setFloor(floor)}><b>All rooms</b></button>}
          {onFloor.map(r => <button key={r.room} className="chip" aria-pressed={selected === r.room} onClick={() => R.setRoom(r.room)} title={`${r.room}: ${attentionText(r.attention)}`}>
            <b>{r.room}</b>{r.attention > 0 && <span className="chip-dot" aria-hidden="true">{r.attention}</span>}<span className="sr"> {attentionText(r.attention)}</span></button>)}
        </div>
      </div>}
    </div>
  );
}

// "Showing: ..." line so a count is never mistaken for a system-wide figure
export function ScopeNote({ what = 'Showing' }) {
  const { label, room, floor } = useRoom();
  return <p className="scope-note"><span className={'scope-tag' + (room || floor !== null ? ' on' : '')}>{room ? 'Room' : floor !== null ? 'Floor' : 'System-wide'}</span> {what}: <b>{label}</b></p>;
}
