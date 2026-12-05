import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, qs, wsName, fmt } from '../api';
import { useApi, useFilters, State, Pager, StatusBadge, Field, Confirm, useToast, useBump } from '../ui.jsx';
import { useRoom, RoomSelector, ScopeNote } from '../room.jsx';
import ExportButton from '../ExportButton.jsx';
import EquipmentFormModal from '../components/EquipmentFormModal.jsx';
import RoomFormModal from '../components/RoomFormModal.jsx';
import Select from '../components/Select.jsx';
import './Admin.css';

const TABS = [['equipment', 'Equipment'], ['rooms', 'Rooms and layout'], ['users', 'Technicians'], ['export', 'Data export']];

function EquipmentTab() {
  const toast = useToast(), bump = useBump(), R = useRoom(), [f, set] = useFilters();
  const [form, setForm] = useState(null), [retire, setRetire] = useState(null), [busy, setBusy] = useState(false);
  const list = useApi('/equipment' + qs({ search: f.search, archived: f.archived, page: f.page, limit: 10, ...R.params }));
  const doRetire = async () => { setBusy(true); try { await api(`/equipment/${retire.e._id}/retire`, { method: 'POST', body: { replaced: retire.replaced } }); toast('Equipment retired'); setRetire(null); bump(); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
  return (
    <>
      {/* One toolbar card holds the scope, the room picker and the filters, so the table starts on the next line */}
      <section className="card admin-toolbar">
        <div className="row between wrap"><ScopeNote what="Managing equipment in" /><button className="btn" onClick={() => setForm({})}>Add equipment</button></div>
        <RoomSelector allowAll />
        <div className="filters admin-filters"><Field label="Search" className="wide"><input type="search" placeholder="PC 1, asset tag, name…" value={f.search || ''} onChange={e => set({ search: e.target.value })} /></Field>
          <Field label="Show"><Select value={f.archived || ''} onChange={e => set({ archived: e.target.value })}><option value="">Active equipment</option><option value="only">Retired only</option><option value="all">All</option></Select></Field></div>
      </section>
      <State loading={list.loading} error={list.error} empty={list.data && !list.data.data.length && 'No equipment found.'}>{list.data && <>
        <div className="table-wrap"><table className="rtable"><thead><tr><th>Name</th><th>Asset tag</th><th>Category</th><th>Room</th><th>Status</th><th><span className="sr">Actions</span></th></tr></thead><tbody>
          {list.data.data.map(e => <tr key={e._id}><td data-label="Name"><b>{wsName(e)}</b>{e.workstation > 0 && e.type !== 'Desktop PC' && <small className="muted"> ({e.name})</small>}{e.archived && <small className="muted"> (retired)</small>}</td><td data-label="Asset tag">{e.assetTag}</td><td data-label="Category">{e.type}</td><td data-label="Room">{e.room}</td><td data-label="Status"><StatusBadge status={e.status} /></td>
            <td className="actions"><Link className="btn secondary sm" to={'/equipment/' + e._id}>View details<span className="sr"> for {e.assetTag}</span></Link><button className="btn secondary sm" onClick={() => setForm({ editId: e._id })}>Edit<span className="sr"> {e.assetTag}</span></button>
              {!e.archived && <button className="btn secondary sm" onClick={() => setRetire({ e, replaced: false })}>Retire<span className="sr"> {e.assetTag}</span></button>}</td></tr>)}
        </tbody></table></div><Pager {...list.data} onPage={p => set({ page: String(p) })} /></>}</State>
      {form && <EquipmentFormModal editId={form.editId} onClose={() => setForm(null)} />}
      {retire && <Confirm title="Retire equipment" danger confirmLabel="Retire" busy={busy} onCancel={() => setRetire(null)} onConfirm={doRetire}>
        <p>{retire.e.assetTag} ({retire.e.room}) will be hidden from active lists and the lab map. Reports, inspections and maintenance history are kept.</p>
        <label className="check"><input type="checkbox" checked={retire.replaced} onChange={e => setRetire({ ...retire, replaced: e.target.checked })} /> Mark as Replaced</label></Confirm>}
    </>
  );
}

function RoomsTab() {
  const toast = useToast(), bump = useBump(), R = useRoom(), layouts = useApi('/layout'), [form, setForm] = useState(null), [busyRoom, setBusyRoom] = useState('');
  const sum = Object.fromEntries(R.rooms.map(r => [r.room, r]));
  const provision = async L => { setBusyRoom(L.room); try { const r = await api(`/layout/${encodeURIComponent(L.room)}/provision`, { method: 'POST', body: {} }); toast(`${L.room}: ${r.created} created, ${r.existing} already existed${r.skipped ? `, ${r.skipped} skipped` : ''}`); bump(); } catch (e) { toast(e.message, 'error'); } setBusyRoom(''); };
  return (
    <>
      <div className="row between wrap"><p className="muted">Every room has 35 PCs in 5 rows of 7. Edit a room to choose where its air conditioner, projector and electric fans are placed.</p><button className="btn" onClick={() => setForm({})}>Add room</button></div>
      <State loading={layouts.loading} error={layouts.error} empty={layouts.data && !layouts.data.length && 'No rooms yet. Add a room, or run "npm run init:rooms" on the server to create all 24.'}>{layouts.data && <div className="table-wrap"><table className="rtable"><thead><tr><th>Room</th><th>Floor</th><th>PCs</th><th>Equipment records</th><th><span className="sr">Actions</span></th></tr></thead><tbody>
        {layouts.data.map(L => { const s = sum[L.room], n = L.workstationCount || L.rows * L.seats; return <tr key={L._id}>
          <td data-label="Room"><b>{L.room}</b></td><td data-label="Floor">{L.floor || '-'}</td><td data-label="PCs">PC 1–{n}</td><td data-label="Equipment records">{s ? s.total : 0}</td>
          <td className="actions"><button className="btn secondary sm" onClick={() => setForm({ layout: L })}>Edit<span className="sr"> {L.room}</span></button><button className="btn secondary sm" disabled={busyRoom === L.room} onClick={() => provision(L)}>{busyRoom === L.room ? 'Working…' : 'Create PC records'}<span className="sr"> for {L.room}</span></button></td></tr>; })}
      </tbody></table></div>}</State>
      {form && <RoomFormModal layout={form.layout} onClose={() => setForm(null)} />}
    </>
  );
}

function UsersTab() {
  const toast = useToast(), bump = useBump(), staff = useApi('/users/staff'), EMPTY = { fullName: '', email: '', password: '' };
  const [f, setF] = useState(EMPTY), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const submit = async e => {
    e.preventDefault(); if (busy) return; setErr('');
    if (f.password.length < 8) return setErr('Password must be at least 8 characters.');
    setBusy(true);
    try { const u = await api('/users', { method: 'POST', body: f }); toast(`Technician account created for ${u.fullName}`); setF(EMPTY); bump(); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <>
      <section className="card"><h2>Add a technician</h2>
        <form onSubmit={submit} className="form-grid admin-form" noValidate>
          <Field label="Full name" required><input value={f.fullName} onChange={set('fullName')} autoComplete="off" /></Field>
          <Field label="Email" required><input type="email" value={f.email} onChange={set('email')} autoComplete="off" /></Field>
          <Field label="Temporary password" required hint="At least 8 characters. Share it with the technician securely."><input type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
          {err && <p className="error full" role="alert">{err}</p>}
          <div className="full row between wrap admin-form-foot"><label className="check"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Show password</label>
            <button className="btn" disabled={busy || !f.fullName.trim() || !f.email.trim() || !f.password}>{busy ? 'Creating…' : 'Create technician account'}</button></div>
        </form></section>
      <section className="card"><h2>Staff accounts</h2>
        <State loading={staff.loading} error={staff.error} empty={staff.data && !staff.data.length && 'No staff accounts.'}>
          <div className="table-wrap"><table className="rtable"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th></tr></thead><tbody>
            {staff.data?.map(u => <tr key={u._id}><td data-label="Name"><b>{u.fullName}</b></td><td data-label="Email">{u.email}</td><td data-label="Role" style={{ textTransform: 'capitalize' }}>{u.role}</td><td data-label="Created">{fmt(u.createdAt)}</td></tr>)}
          </tbody></table></div></State></section>
    </>
  );
}

export default function Admin() {
  const [f, set] = useFilters(), tab = TABS.some(t => t[0] === f.tab) ? f.tab : 'equipment';
  return (
    <>
      <div className="page-head"><div><h1>Administration</h1><p className="muted crumbs">Equipment, rooms, accounts and data export.</p></div></div>
      <div className="tabs" role="tablist" aria-label="Administration sections">{TABS.map(([k, l]) => <button key={k} role="tab" id={'tab-' + k} aria-selected={tab === k} aria-controls="admin-panel" tabIndex={tab === k ? 0 : -1} className="tab" onClick={() => set({ tab: k === 'equipment' ? '' : k, page: '1' })}>{l}</button>)}</div>
      <div id="admin-panel" role="tabpanel" aria-labelledby={'tab-' + tab} className="stack">
        {tab === 'equipment' && <EquipmentTab />}
        {tab === 'rooms' && <RoomsTab />}
        {tab === 'users' && <UsersTab />}
        {tab === 'export' && <section className="card"><h2>Data export</h2><p className="muted">Every record of one kind, as a CSV file. Filtered exports are on the Equipment and Reports pages.</p>
          <ul className="export-list">{[['equipment', 'Equipment inventory', 'Every unit with its room, workstation, status and dates'], ['reports', 'Issue reports', 'Every report with urgency, technician, status and resolution'], ['maintenance', 'Maintenance history', 'Repairs, progress notes and resolutions per unit'], ['inspections', 'Inspection records', 'Every inspection with its result and failed checklist items']]
            .map(([t, l, what]) => <li key={t}><div><b>{l}</b><small className="muted">{what}</small></div><ExportButton type={t} label="Download CSV" /></li>)}</ul></section>}
      </div>
    </>
  );
}
