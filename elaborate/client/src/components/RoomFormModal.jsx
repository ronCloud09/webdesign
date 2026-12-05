import { useState } from 'react';
import { api, PLACE_ITEMS, ZONES } from '../api';
import { Field, Modal, useBump, useToast } from '../ui.jsx';
import Select from './Select.jsx';

// Create or edit one laboratory: its name / floor and where the air conditioner, projector and the 4 electric fans are placed.
// Every room has 35 PCs in 5 rows of 7, so there is no grid to configure.
export default function RoomFormModal({ layout, onClose }) {
  const toast = useToast(), bump = useBump(), edit = !!layout;
  const [f, setF] = useState({ room: layout?.room || '', floor: layout?.floor || 1 });
  const [zones, setZones] = useState(() => Object.fromEntries((layout?.sharedPlacements || []).map(p => [p.type, p.zone]))), [pcs, setPcs] = useState(false);
  const [errs, setErrs] = useState({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const ccl = /^CCL\d{3}$/i.test(f.room.trim());
  const save = async e => {
    e.preventDefault(); if (busy) return;
    if (!f.room.trim()) { setErrs({ room: 'Room name is required.' }); return; }
    setErrs({}); setErr(''); setBusy(true);
    try {
      const room = f.room.trim().toUpperCase().startsWith('CCL') ? f.room.trim().toUpperCase() : f.room.trim();
      // Only the chosen (non-default) placements are stored; everything else uses its default position
      const sharedPlacements = Object.entries(zones).filter(([k, z]) => z && PLACE_ITEMS.some(i => i[0] === k)).map(([type, zone]) => ({ type, zone }));
      await api('/layout', { method: 'PUT', body: { room, rows: layout?.rows ?? 5, seats: layout?.seats ?? 7, workstationCount: layout?.workstationCount || layout?.capacity || 35, floor: Number(f.floor), sharedPlacements } });
      let msg = edit ? `${room} saved. The floor plan now shows the new placement.` : `${room} created`;
      if (!edit || pcs) { const r = await api(`/layout/${encodeURIComponent(room)}/provision`, { method: 'POST', body: { pcs } }); msg += ` ${r.created} equipment record(s) created.`; }
      toast(msg); bump(); onClose();
    } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Modal title={edit ? `Edit room ${layout.room}` : 'Add room'} size="lg" busy={busy} onClose={onClose}
      footer={<><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn" form="room-form" disabled={busy}>{busy ? 'Saving…' : edit ? 'Save room' : 'Create room'}</button></>}>
      <form id="room-form" onSubmit={save} className="form-grid" noValidate autoComplete="off">
        <Field label="Room name" required error={errs.room} hint="Use CCL + floor + two digits, e.g. CCL102 (floor 1, room 02)."><input value={f.room} onChange={e => setF({ ...f, room: e.target.value })} disabled={edit} /></Field>
        <Field label="Floor" hint={ccl ? 'Set automatically from the room name.' : 'Only needed for rooms that do not follow the CCL naming.'}><input type="number" min="0" max="9" value={ccl ? f.room.trim()[3] : f.floor} onChange={e => setF({ ...f, floor: e.target.value })} disabled={ccl} /></Field>
        <p className="muted small full">Every room has 35 PCs: row 1 along the left wall, rows 2 and 3 in the middle, row 4 along the right wall and row 5 at the back.</p>
        <fieldset className="full"><legend>Where things are placed</legend>
          <p className="muted small">Put the two air conditioners, the projector and each electric fan in a corner or against a wall. “Default” keeps the standard spot (the two air conditioners hang on the left wall, facing the two doors). The Lab Map updates as soon as you save.</p>
          <div className="form-grid">{PLACE_ITEMS.map(([k, label, def]) => <Field key={k} label={label}><Select value={zones[k] || ''} onChange={e => setZones({ ...zones, [k]: e.target.value })}><option value="">Default ({def})</option>{ZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>)}</div>
        </fieldset>
        <label className="check full"><input type="checkbox" checked={pcs} onChange={e => setPcs(e.target.checked)} /> Also create PC 1 to PC 35 records now (optional: PCs are normally entered by hand on the Lab Map). Existing records are never changed.</label>
        {err && <p className="error full" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
