import { useEffect, useMemo, useRef, useState } from 'react';
import { api, CATEGORIES, STATUSES, pad2 } from '../api';
import { Field, Modal, useApi, useBump, useFocusFirstError, useToast } from '../ui.jsx';
import { useRoom } from '../room.jsx';
import Select from './Select.jsx';

const EMPTY = { assetTag: '', name: '', type: 'Desktop PC', brand: '', model: '', serialNumber: '', room: '', workstation: 0, status: 'Working', remarks: '' };
// A desktop lives at a PC row; air conditioners, fans and projectors are mounted in the room and belong to no PC.
const FIXTURES = ['Air Conditioner', 'Electric Fan', 'Projector'];
const PC_NUMBERS = Array.from({ length: 35 }, (_, i) => i + 1);

// Add / edit equipment. The server validates the room and workstation and derives row and seat from the room layout.
export default function EquipmentFormModal({ editId, defaults, onClose, onSaved }) {
  const toast = useToast(), bump = useBump(), R = useRoom(), touched = useRef({});
  const [f, setF] = useState({ ...EMPTY, room: R.room || R.lastRoom || R.rooms[0]?.room || '', ...defaults }), [errs, setErrs] = useState({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(!!editId);
  useEffect(() => { if (!editId) return; api('/equipment/' + editId).then(e => { touched.current = { assetTag: 1, name: 1 }; setF({ ...EMPTY, ...e, workstation: e.workstation || 0 }); }).catch(x => setErr(x.message)).finally(() => setLoading(false)); }, [editId]);
  const set = k => e => { if (k === 'assetTag' || k === 'name') touched.current[k] = 1; setF({ ...f, [k]: e.target.value }); };
  useFocusFirstError(errs);
  const isDesktop = f.type === 'Desktop PC', isFixture = FIXTURES.includes(f.type);
  // Active desktops already in the chosen room: their PC number cannot be chosen again
  const roomEq = useApi(f.room ? '/equipment/all?room=' + encodeURIComponent(f.room) : null);
  const takenPc = useMemo(() => new Set((roomEq.data || []).filter(x => x.type === 'Desktop PC' && x.workstation > 0 && x._id !== editId).map(x => x.workstation)), [roomEq.data, editId]);
  // Keep the desktop on a free PC: when the room or category makes the current choice unusable, take the lowest free one
  useEffect(() => {
    if (f.type !== 'Desktop PC' || !roomEq.data) return;
    const ws = Number(f.workstation) || 0;
    if (ws && !takenPc.has(ws)) return;
    const free = PC_NUMBERS.find(n => !takenPc.has(n));
    if (free) setF(x => ({ ...x, workstation: free }));
  }, [f.type, f.room, f.workstation, roomEq.data, takenPc]);
  // Switching category adjusts the workstation, so the pair is never invalid before saving
  const setType = e => {
    const type = e.target.value;
    setF(x => ({ ...x, type, workstation: FIXTURES.includes(type) ? 0 : type === 'Desktop PC' && !(Number(x.workstation) > 0) ? 1 : x.workstation }));
  };
  // Suggest standard identifiers for equipment at a workstation until the user types their own
  const PFX = { Monitor: 'MON', Keyboard: 'KB', Mouse: 'MS', Headset: 'HS', UPS: 'UPS', Chair: 'CH', Printer: 'PRN', Other: 'EQ' };
  useEffect(() => {
    if (editId || !(Number(f.workstation) > 0) || !f.room || !PFX[f.type] && f.type !== 'Desktop PC') return;
    const n = Number(f.workstation), pc = f.type === 'Desktop PC', pcTag = `${f.room}-PC${pad2(n)}`;
    const next = { ...(!touched.current.name && { name: pc ? `PC ${n}` : f.type }), ...(!touched.current.assetTag && { assetTag: pc ? pcTag : `${pcTag}-${PFX[f.type]}` }) };
    if (Object.keys(next).length) setF(x => ({ ...x, ...next }));
  }, [f.type, f.workstation, f.room, editId]);
  const save = async e => {
    e.preventDefault(); if (busy) return;
    const v = {}, ws = Number(f.workstation) || 0;
    if (!f.assetTag.trim()) v.assetTag = 'Asset tag is required.';
    if (!f.name.trim()) v.name = 'Name is required.';
    if (!f.room) v.room = 'Room is required.';
    const wsOk = isDesktop ? Number.isInteger(ws) && ws >= 1 && ws <= 35 : isFixture ? ws === 0 : Number.isInteger(ws) && ws >= 0 && ws <= 35;
    if (!wsOk) v.workstation = isDesktop ? 'Choose the PC this desktop stands at.' : isFixture ? 'Wall equipment is not assigned to a PC.' : 'Enter a whole number between 0 and 35.';
    setErrs(v); setErr('');
    if (Object.keys(v).length) return;
    setBusy(true);
    try { const saved = await api('/equipment' + (editId ? '/' + editId : ''), { method: editId ? 'PUT' : 'POST', body: { ...f, workstation: ws } }); toast(editId ? 'Equipment updated' : 'Equipment added'); bump(); onSaved?.(saved); onClose(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Modal title={editId ? 'Edit equipment' : 'Add equipment'} size="lg" busy={busy} onClose={onClose}
      footer={<><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn" form="equipment-form" disabled={busy || loading}>{busy ? 'Saving…' : editId ? 'Save changes' : 'Add equipment'}</button></>}>
      {loading ? <p className="state" role="status">Loading…</p> :
        <form id="equipment-form" onSubmit={save} className="form-grid" noValidate autoComplete="off">
          <Field label="Room" required error={errs.room}><Select aria-invalid={!!errs.room} value={f.room} onChange={set('room')}><option value="">Select room</option>{[...new Set([...(f.room ? [f.room] : []), ...R.rooms.map(r => r.room)])].map(room => <option key={room}>{room}</option>)}</Select></Field>
          {isDesktop && <Field label="Workstation (PC number)" required error={errs.workstation} hint="Desktops are only placed at a PC on the room plan. PCs that already have a desktop cannot be chosen.">
            <Select value={f.workstation || ''} onChange={set('workstation')} aria-invalid={!!errs.workstation}>
              {!(Number(f.workstation) > 0) && <option value="">Select a PC…</option>}
              {PC_NUMBERS.map(n => <option key={n} value={n} disabled={takenPc.has(n)}>{takenPc.has(n) ? `PC ${n} (already has a desktop)` : `PC ${n}`}</option>)}
            </Select></Field>}
          {isFixture && <Field label="Workstation" hint={`${f.type} is mounted in the room, so it is not tied to a PC row.`}><input value="Wall equipment" readOnly disabled /></Field>}
          {!isDesktop && !isFixture && <Field label="Workstation number" error={errs.workstation} hint="PC 1 to 35 for equipment at a desk; 0 for shared equipment"><input type="number" min="0" max="35" aria-invalid={!!errs.workstation} value={f.workstation} onChange={set('workstation')} /></Field>}
          <Field label="Category" required><Select value={f.type} onChange={setType}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Name" required error={errs.name} hint="Workstation PCs are simply named PC 1, PC 2…"><input aria-invalid={!!errs.name} value={f.name} onChange={set('name')} /></Field>
          <Field label="Asset tag (unique)" required error={errs.assetTag} hint="e.g. CCL102-PC01"><input aria-invalid={!!errs.assetTag} value={f.assetTag} onChange={set('assetTag')} /></Field>
          <Field label="Brand"><input value={f.brand} onChange={set('brand')} /></Field>
          <Field label="Model"><input value={f.model} onChange={set('model')} /></Field>
          <Field label="Serial number (optional)"><input value={f.serialNumber} onChange={set('serialNumber')} /></Field>
          {editId && <Field label="Status"><Select value={f.status} onChange={set('status')}>{STATUSES.map(c => <option key={c}>{c}</option>)}</Select></Field>}
          <Field label="Remarks" className="full"><textarea rows="2" value={f.remarks} onChange={set('remarks')} /></Field>
          {err && <p className="error full" role="alert">{err}</p>}
        </form>}
    </Modal>
  );
}
