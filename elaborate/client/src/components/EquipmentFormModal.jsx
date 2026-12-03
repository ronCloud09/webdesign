import { useEffect, useRef, useState } from 'react';
import { api, CATEGORIES, STATUSES, pad2 } from '../api';
import { Field, Modal, useBump, useToast } from '../ui.jsx';
import { useRoom } from '../room.jsx';

const EMPTY = { assetTag: '', name: '', type: 'Desktop PC', brand: '', model: '', serialNumber: '', room: '', workstation: 0, status: 'Working', remarks: '' };

// Add / edit equipment. The server validates the room and workstation and derives row and seat from the room layout.
export default function EquipmentFormModal({ editId, defaults, onClose, onSaved }) {
  const toast = useToast(), bump = useBump(), R = useRoom(), touched = useRef({});
  const [f, setF] = useState({ ...EMPTY, room: R.room || R.lastRoom || R.rooms[0]?.room || '', ...defaults }), [errs, setErrs] = useState({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(!!editId);
  useEffect(() => { if (!editId) return; api('/equipment/' + editId).then(e => { touched.current = { assetTag: 1, name: 1 }; setF({ ...EMPTY, ...e, workstation: e.workstation || 0 }); }).catch(x => setErr(x.message)).finally(() => setLoading(false)); }, [editId]);
  const set = k => e => { if (k === 'assetTag' || k === 'name') touched.current[k] = 1; setF({ ...f, [k]: e.target.value }); };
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
    if (!Number.isInteger(ws) || ws < 0) v.workstation = 'Enter a whole number (0 for shared equipment).';
    setErrs(v); setErr('');
    if (Object.keys(v).length) return;
    setBusy(true);
    try { const saved = await api('/equipment' + (editId ? '/' + editId : ''), { method: editId ? 'PUT' : 'POST', body: { ...f, workstation: ws } }); toast(editId ? 'Equipment updated' : 'Equipment added'); bump(); onSaved?.(saved); onClose(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Modal title={editId ? 'Edit equipment' : 'Add equipment'} size="lg" busy={busy} onClose={onClose}
      footer={<><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn" form="equipment-form" disabled={busy || loading}>{busy ? 'Saving…' : editId ? 'Save changes' : 'Add equipment'}</button></>}>
      {loading ? <p className="state" role="status">Loading…</p> :
        <form id="equipment-form" onSubmit={save} className="form-grid" noValidate>
          <Field label="Room" required error={errs.room}><select value={f.room} onChange={set('room')}><option value="">Select room</option>{R.rooms.map(r => <option key={r.room}>{r.room}</option>)}</select></Field>
          <Field label="Workstation number" error={errs.workstation} hint="1 to 35 for equipment at a PC desk; 0 for shared equipment or wall fans"><input type="number" min="0" value={f.workstation} onChange={set('workstation')} /></Field>
          <Field label="Category" required><select value={f.type} onChange={set('type')}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Name" required error={errs.name} hint="Workstation PCs are simply named PC 1, PC 2..."><input value={f.name} onChange={set('name')} /></Field>
          <Field label="Asset tag (unique)" required error={errs.assetTag} hint="e.g. CCL102-PC01"><input value={f.assetTag} onChange={set('assetTag')} /></Field>
          <Field label="Brand"><input value={f.brand} onChange={set('brand')} /></Field>
          <Field label="Model"><input value={f.model} onChange={set('model')} /></Field>
          <Field label="Serial number (optional)"><input value={f.serialNumber} onChange={set('serialNumber')} /></Field>
          {editId && <Field label="Status"><select value={f.status} onChange={set('status')}>{STATUSES.map(c => <option key={c}>{c}</option>)}</select></Field>}
          <Field label="Remarks" className="full"><textarea rows="2" value={f.remarks} onChange={set('remarks')} /></Field>
          {err && <p className="error full" role="alert">{err}</p>}
        </form>}
    </Modal>
  );
}
