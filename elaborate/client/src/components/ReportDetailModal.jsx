import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDT, REPORT_STATUSES, roomWs } from '../api';
import { Field, Modal, ReportBadge, UrgencyBadge, StatusBadge, useBump, useToast } from '../ui.jsx';
import { isStaff } from '../auth.jsx';

// Report details, history and (for staff) the workflow actions: assign, change status, repair action, notes, resolution.
export default function ReportDetailModal({ r, user, techs, onClose }) {
  const toast = useToast(), bump = useBump(), admin = user.role === 'admin', staff = isStaff(user), eq = r.equipmentId;
  const [f, setF] = useState({ status: r.status, assignedTo: r.assignedTo?._id || '', note: '', action: '', resolutionNotes: r.resolutionNotes || '' }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const finishing = ['Resolved', 'Closed'].includes(f.status);
  const save = async e => {
    e.preventDefault(); if (busy) return;
    setBusy(true); setErr('');
    const body = {};
    if (f.status !== r.status) body.status = f.status;
    if ((f.assignedTo || '') !== (r.assignedTo?._id || '')) body.assignedTo = f.assignedTo;
    if (f.note.trim()) body.note = f.note.trim();
    if (f.action.trim()) body.action = f.action.trim();
    if (f.resolutionNotes.trim() !== (r.resolutionNotes || '')) body.resolutionNotes = f.resolutionNotes;
    if (finishing && f.status !== r.status) body.resolutionNotes = f.resolutionNotes;
    try { await api('/reports/' + r._id, { method: 'PATCH', body }); toast(`${r.refNo} updated`); bump(); onClose(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Modal title={`Report ${r.refNo}`} size="lg" busy={busy} onClose={onClose}
      footer={staff ? <><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Close</button><button className="btn" form="report-manage" disabled={busy}>{busy ? 'Saving…' : 'Save update'}</button></> : <button className="btn" onClick={onClose}>Close</button>}>
      <div className="row wrap between"><div>{eq ? <b>{eq.workstation ? `PC ${eq.workstation}` : eq.name} · {eq.assetTag}</b> : 'Removed equipment'}<div className="muted small">{eq ? roomWs(eq) : ''}</div></div><span className="row"><UrgencyBadge urgency={r.urgency} /><ReportBadge status={r.status} /></span></div>
      <dl className="kv">
        {[['Issue', `${r.issueCategory}: ${r.issueType}`], ['Submitted', `${fmtDT(r.reportDate)} by ${r.reporterId?.fullName || '-'}`], ['Technician', r.assignedTo?.fullName || 'Unassigned'], ['Equipment status', eq ? null : '-']].filter(x => x[1] !== null).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        {eq && <div><dt>Equipment status</dt><dd><StatusBadge status={eq.status || 'Working'} /> <Link to={'/equipment/' + eq._id} onClick={onClose}>View equipment</Link></dd></div>}
      </dl>
      <p>{r.description}</p>
      {r.photoUrl && <a href={r.photoUrl} target="_blank" rel="noreferrer"><img className="thumb" src={r.photoUrl} alt="Report attachment" /></a>}
      {r.resolutionNotes && <p><b>Resolution:</b> {r.resolutionNotes}{r.resolvedAt && <small className="muted"> ({fmtDT(r.resolvedAt)})</small>}</p>}
      <h3 className="mt">History</h3>
      <ol className="history">{r.history.map(h => <li key={h._id}><b>{h.status}</b>: {h.note} <small className="muted">{h.by}, {fmtDT(h.at)}</small></li>)}</ol>
      {staff && <form id="report-manage" onSubmit={save} className="form-grid manage" noValidate>
        <h3 className="full">Update this report</h3>
        <Field label="Assigned technician">{admin ? <select value={f.assignedTo} onChange={set('assignedTo')}><option value="">Unassigned</option>{techs.map(t => <option key={t._id} value={t._id}>{t.fullName}</option>)}</select>
          : <select value={f.assignedTo} onChange={set('assignedTo')}><option value="">Unassigned</option><option value={user._id}>Me ({user.fullName})</option>{r.assignedTo && r.assignedTo._id !== user._id && <option value={r.assignedTo._id}>{r.assignedTo.fullName}</option>}</select>}</Field>
        <Field label="Workflow status"><select value={f.status} onChange={set('status')}>{REPORT_STATUSES.map(s => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Repair action taken"><input value={f.action} onChange={set('action')} placeholder="e.g. Replaced power cable" /></Field>
        <Field label="Progress note"><input value={f.note} onChange={set('note')} /></Field>
        <Field label={`Resolution notes${finishing ? ' *' : ''}`} className="full"><textarea rows="2" value={f.resolutionNotes} onChange={set('resolutionNotes')} placeholder="Required (10+ characters) when resolving or closing" /></Field>
        {err && <p className="error full" role="alert">{err}</p>}
      </form>}
    </Modal>
  );
}
