import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { api, fmt, fmtDT, STATUSES, wsName, roomWs } from '../api';
import { useApi, State, StatusBadge, ReportBadge, UrgencyBadge, Confirm, useToast, useBump } from '../ui.jsx';
import { useAuth, isStaff } from '../auth.jsx';
import { useRoom } from '../room.jsx';
import { useReport } from '../report.jsx';
import EquipmentFormModal from '../components/EquipmentFormModal.jsx';
import InspectModal from '../components/InspectModal.jsx';

function Qr({ equipment }) {
  const [src, setSrc] = useState('');
  const url = `${location.origin}/equipment/${equipment._id}`;
  useEffect(() => { QRCode.toDataURL(url, { width: 240, margin: 1 }).then(setSrc); }, [url]);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const print = () => {
    const w = window.open('', '_blank', 'width=360,height=440');
    if (!w) return;
    w.document.write(`<title>${esc(equipment.assetTag)}</title><body style="font-family:sans-serif;text-align:center"><img src="${src}" width="240"><h2 style="margin:4px">${esc(equipment.assetTag)}</h2><div>${esc(wsName(equipment))}</div><div>${esc(equipment.room)}</div></body>`);
    w.document.close(); w.onload = () => w.print();
  };
  return (
    <section className="card"><h2>QR label</h2>
      {src && <img src={src} width="160" height="160" alt={`QR code for ${equipment.assetTag}`} />}
      <p className="muted small">Scanning opens this page. Encodes {url}</p>
      <div className="row wrap"><a className="btn secondary" href={src} download={`${equipment.assetTag}-qr.png`}>Download PNG</a><button className="btn secondary" onClick={print}>Print label</button></div>
    </section>
  );
}

export default function EquipmentDetail() {
  const { id } = useParams(), { user } = useAuth(), nav = useNavigate(), toast = useToast(), bump = useBump(), R = useRoom(), openReport = useReport(), [sp, setSp] = useSearchParams();
  const basic = useApi(`/equipment/${id}`), det = useApi(user ? `/equipment/${id}/details` : null);
  const [status, setStatus] = useState(''), [retire, setRetire] = useState(null), [busy, setBusy] = useState(false), [editing, setEditing] = useState(false), [inspecting, setInspecting] = useState(sp.get('inspect') === '1');
  const eq = det.data?.equipment || basic.data, staff = isStaff(user), admin = user?.role === 'admin';
  useEffect(() => { if (eq) setStatus(eq.status); }, [eq?.status]);
  useEffect(() => { if (sp.get('inspect')) { const n = new URLSearchParams(sp); n.delete('inspect'); setSp(n, { replace: true }); } }, []);   // old inspection links open the dialog
  const act = async (fn, ok) => { setBusy(true); try { await fn(); toast(ok); bump(); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
  const active = det.data?.reports.filter(r => ['Open', 'Assigned', 'In Progress'].includes(r.status)) || [], past = det.data?.reports.filter(r => !active.includes(r)) || [];
  const hasRoom = eq && R.rooms.some(r => r.room === eq.room);
  return (
    <State loading={basic.loading} error={basic.error}>{eq && <>
      <p><Link to="/equipment">Back to equipment</Link></p>
      <div className="page-head"><div><h1>{wsName(eq)} <span className="muted h1-sub">{eq.assetTag}</span></h1><p className="muted">{roomWs(eq)} · {eq.type}</p></div><StatusBadge status={eq.status} icon /></div>
      {eq.archived && <p className="notice">This equipment is retired. Its history is preserved.</p>}
      <div className="row wrap">
        {!eq.archived && <button className="btn" onClick={() => openReport(eq._id)}>{user ? 'Report an issue' : 'Log in to report an issue'}</button>}
        {staff && !eq.archived && <button className="btn secondary" onClick={() => setInspecting(true)}>Start inspection</button>}
        {hasRoom && <Link className="btn secondary" to="/map" onClick={() => R.setRoom(eq.room)}>View on Lab Map</Link>}
        {admin && <button className="btn secondary" onClick={() => setEditing(true)}>Edit</button>}
        {admin && !eq.archived && <button className="btn secondary" onClick={() => setRetire({ replaced: false })}>Retire</button>}
      </div>
      <div className="grid2">
        <section className="card"><h2>Information</h2>
          <dl className="kv">{[['Equipment ID', eq._id], ['Asset tag', eq.assetTag], ['Name', wsName(eq)], ['Room', eq.room], ['Floor', eq.floor || '-'], ['Workstation', eq.workstation ? `PC ${eq.workstation}` : 'Shared equipment'], ['Category', eq.type], ['Brand', eq.brand || '-'], ['Model', eq.model || '-'], ['Serial number', eq.serialNumber || '-'], ['Registered', fmt(eq.dateAdded)], ['Last inspection', fmt(eq.lastInspection)], ['Last reported', fmt(eq.lastReported)], ['Remarks', eq.remarks || '-']]
            .map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {admin && !eq.archived && <div className="row wrap mt"><label className="field"><span>Update status</span><select value={status} onChange={e => setStatus(e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
            <button className="btn" disabled={busy || status === eq.status} onClick={() => act(() => api(`/equipment/${eq._id}`, { method: 'PUT', body: { status } }), 'Status updated')}>Save status</button></div>}
        </section>
        {admin && <Qr equipment={eq} />}
      </div>
      {!user ? <p className="muted"><Link to="/login">Log in</Link> to see reports and history for this equipment.</p> :
        <State loading={det.loading} error={det.error}>{det.data && <>
          <section className="card"><h2>Active issues ({active.length})</h2>
            <State empty={!active.length && 'No unresolved issues.'}><ul className="list">{active.map(r => <li key={r._id}><b>{r.refNo}</b> {r.issueCategory}: {r.issueType} <UrgencyBadge urgency={r.urgency} /> <ReportBadge status={r.status} /><br /><small className="muted">{r.description} - {fmtDT(r.reportDate)}</small></li>)}</ul></State></section>
          <section className="card"><h2>Previous reports ({past.length})</h2>
            <State empty={!past.length && 'No previous reports.'}><ul className="list">{past.map(r => <li key={r._id}><b>{r.refNo}</b> {r.issueType} <ReportBadge status={r.status} /><br /><small className="muted">{fmtDT(r.reportDate)}{r.resolutionNotes && ` - ${r.resolutionNotes}`}</small></li>)}</ul></State></section>
          {staff && <div className="grid2">
            <section className="card"><h2>Maintenance history</h2>
              <State empty={!det.data.maintenance.length && 'No maintenance records.'}><ul className="list">{det.data.maintenance.map(m => <li key={m._id}><b>{m.kind}</b>{m.action && `: ${m.action}`}{m.note && ` - ${m.note}`}<br /><small className="muted">{m.technicianId?.fullName}, {fmtDT(m.createdAt)} {m.reportId && `(${m.reportId.refNo})`}</small></li>)}</ul></State></section>
            <section className="card"><h2>Inspection history</h2>
              <State empty={!det.data.inspections.length && 'No inspections recorded.'}><ul className="list">{det.data.inspections.map(i => <li key={i._id}><b>{i.overall}</b> {i.items.filter(x => x.result === 'Fail').length > 0 && `- failed: ${i.items.filter(x => x.result === 'Fail').map(x => x.label).join('; ')}`}{i.remarks && ` - ${i.remarks}`}<br /><small className="muted">{i.inspectorId?.fullName}, {fmtDT(i.createdAt)} {i.reportId && `(${i.reportId.refNo})`}</small></li>)}</ul></State></section>
          </div>}
        </>}</State>}
      {inspecting && <InspectModal equipment={eq} onClose={() => setInspecting(false)} />}
      {editing && <EquipmentFormModal editId={eq._id} onClose={() => setEditing(false)} />}
      {retire && <Confirm title="Retire equipment" danger confirmLabel="Retire" busy={busy} onCancel={() => setRetire(null)}
        onConfirm={() => act(() => api(`/equipment/${eq._id}/retire`, { method: 'POST', body: retire }).then(() => setRetire(null)), 'Equipment retired')}>
        <p>{eq.assetTag} will be hidden from active lists and from the lab map. Reports, inspections and maintenance history are kept.</p>
        <label className="check"><input type="checkbox" checked={retire.replaced} onChange={e => setRetire({ replaced: e.target.checked })} /> Mark as Replaced (permanently replaced by another unit)</label>
      </Confirm>}
    </>}</State>
  );
}
