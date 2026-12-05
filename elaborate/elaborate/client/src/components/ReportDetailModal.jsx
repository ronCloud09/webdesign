import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDT, REPORT_STATUSES, roomWs } from '../api';
import { Field, Modal, ReportBadge, UrgencyBadge, StatusBadge, useBump, useToast } from '../ui.jsx';
import { isStaff } from '../auth.jsx';
import Select from './Select.jsx';

// The report moves through these steps; each one has a single obvious action instead of a free-form status dropdown.
const FLOW = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed'];
const NEXT = {
  Open: { status: 'In Progress', verb: 'Accept and start work', hint: 'Nobody is working on this yet. Accepting puts the report in your name and starts the work.' },
  Assigned: { status: 'In Progress', verb: 'Start work', hint: 'A technician is assigned. Start work when you get to the unit.' },
  'In Progress': { status: 'Resolved', verb: 'Mark resolved', hint: 'Record what you did and describe the fix; that closes the issue and writes the maintenance history.' },
  Resolved: { status: 'Closed', verb: 'Close report', hint: 'The fix is recorded. Close the report once the issue is confirmed gone.' }
};

// Report details, history and (for staff) the workflow: assign, progress notes, resolve, close. The advanced form keeps every
// field available for admins without making technicians walk through all of them for a routine update.
export default function ReportDetailModal({ r, user, techs, onClose }) {
  const toast = useToast(), bump = useBump(), admin = user.role === 'admin', staff = isStaff(user), eq = r.equipmentId;
  const [f, setF] = useState({ status: r.status, assignedTo: r.assignedTo?._id || '', note: '', action: '', resolutionNotes: r.resolutionNotes || '' });
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [more, setMore] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const resolving = r.status === 'In Progress';
  // An admin cannot accept a report on a technician's behalf, so that one step is offered in the advanced options instead
  const next = r.status === 'Open' && admin ? null : NEXT[r.status];
  const hint = next ? next.hint : r.status === 'Open' ? 'Assign a technician under "All update options"; the report moves to Assigned automatically.' : 'This report is closed. Its history is kept.';

  const send = async (body, done) => {
    if (busy) return;
    setBusy(true); setErr('');
    try { await api('/reports/' + r._id, { method: 'PATCH', body }); toast(`${r.refNo}: ${done}`); bump(); onClose(); }
    catch (x) { setErr(x.message); setBusy(false); }
  };
  const step = () => {
    if (!next) return;
    if (next.status === 'Resolved' && f.resolutionNotes.trim().length < 10) {
      return setErr('Describe the repair in the resolution notes (at least 10 characters).');
    }
    const body = { status: next.status };
    if (f.action.trim()) body.action = f.action.trim();
    if (next.status === 'Resolved') body.resolutionNotes = f.resolutionNotes.trim();
    else if (f.note.trim()) body.note = f.note.trim();
    send(body, `moved to ${next.status}`);
  };
  const logNote = () => f.note.trim() && send({ note: f.note.trim() }, 'progress note logged');
  const save = async e => {
    e.preventDefault();
    const body = {};
    if (f.status !== r.status) body.status = f.status;
    if ((f.assignedTo || '') !== (r.assignedTo?._id || '')) body.assignedTo = f.assignedTo;
    if (f.note.trim()) body.note = f.note.trim();
    if (f.action.trim()) body.action = f.action.trim();
    if (f.resolutionNotes.trim() !== (r.resolutionNotes || '')) body.resolutionNotes = f.resolutionNotes.trim();
    const finishing = ['Resolved', 'Closed'].includes(f.status) && f.status !== r.status;
    if (finishing && f.resolutionNotes.trim().length < 10) return setErr('Resolution notes (at least 10 characters) are required to resolve or close a report');
    send(body, 'updated');
  };
  return (
    <Modal title={`Report ${r.refNo}`} size="lg" busy={busy} onClose={onClose}
      footer={staff
        ? <><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Close</button>
            {more
              ? <button className="btn" form="report-manage" disabled={busy}>{busy ? 'Saving…' : 'Save update'}</button>
              : next && <button type="button" className="btn" onClick={step} disabled={busy}>{busy ? 'Saving…' : next.verb}</button>}</>
        : <button className="btn" onClick={onClose}>Close</button>}>
      <div className="row wrap between"><div>{eq ? <b>{eq.workstation ? `PC ${eq.workstation}` : eq.name} · {eq.assetTag}</b> : 'Removed equipment'}<div className="muted small">{eq ? roomWs(eq) : ''}</div></div><span className="row"><UrgencyBadge urgency={r.urgency} /><ReportBadge status={r.status} /></span></div>
      <dl className="kv">
        {[['Issue', `${r.issueCategory}: ${r.issueType}`], ['Submitted', `${fmtDT(r.reportDate)} by ${r.reporterId?.fullName || '-'}`], ['Technician', r.assignedTo?.fullName || 'Unassigned']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        {eq && <div><dt>Equipment status</dt><dd><StatusBadge status={eq.status || 'Working'} /> <Link to={'/equipment/' + eq._id} onClick={onClose}>View equipment</Link></dd></div>}
      </dl>
      <p>{r.description}</p>
      {r.photoUrl && <a href={r.photoUrl} target="_blank" rel="noreferrer"><img className="thumb" src={r.photoUrl} alt="Report attachment" /></a>}
      {r.resolutionNotes && <p><b>Resolution:</b> {r.resolutionNotes}{r.resolvedAt && <small className="muted"> ({fmtDT(r.resolvedAt)})</small>}</p>}
      <h3 className="mt">History</h3>
      <ol className="history">{r.history.map(h => <li key={h._id}><b>{h.status}</b>: {h.note} <small className="muted">{h.by}, {fmtDT(h.at)}</small></li>)}</ol>
      {staff && <>
        <section className="panel workflow" aria-label="Update this report">
          <div className="row wrap between"><h3>Update this report</h3><ReportBadge status={r.status} /></div>
          <ol className="flow" aria-label="Workflow steps">{FLOW.map((s, i) => <li key={s} aria-current={s === r.status ? 'step' : undefined}
            className={s === r.status ? 'on' : i < FLOW.indexOf(r.status) ? 'done' : ''}>{s}</li>)}</ol>
          <p className="muted small">{hint}</p>
          {resolving && <div className="form-grid mt">
            <Field label="Repair action taken" className="full"><input value={f.action} onChange={set('action')} placeholder="e.g. Replaced the power cable" /></Field>
            <Field label="Resolution notes" required className="full" hint="At least 10 characters. Saved to the report history and the maintenance log.">
              <textarea rows="2" value={f.resolutionNotes} onChange={set('resolutionNotes')} placeholder="What was wrong and what you did to fix it" />
            </Field>
          </div>}
          {(r.status === 'Assigned' || r.status === 'In Progress') && <div className="log-note">
            <Field label="Progress note (optional)"><input value={f.note} onChange={set('note')} placeholder="Parts ordered, waiting on the lab, retested…" /></Field>
            <button type="button" className="btn secondary" onClick={logNote} disabled={busy || !f.note.trim()}>Log note</button>
          </div>}
        </section>
        <details className="manage-more" onToggle={e => setMore(e.currentTarget.open)}>
          <summary>All update options</summary>
          <form id="report-manage" onSubmit={save} className="form-grid manage" noValidate>
            <Field label="Assigned technician">{admin ? <Select value={f.assignedTo} onChange={set('assignedTo')}><option value="">Unassigned</option>{techs.map(t => <option key={t._id} value={t._id}>{t.fullName}</option>)}</Select>
              : <Select value={f.assignedTo} onChange={set('assignedTo')}>{!r.assignedTo && <option value="" disabled>Unassigned</option>}<option value={user._id}>Me ({user.fullName})</option>{r.assignedTo && r.assignedTo._id !== user._id && <option value={r.assignedTo._id}>{r.assignedTo.fullName}</option>}</Select>}</Field>
            <Field label="Workflow status"><Select value={f.status} onChange={set('status')}>{REPORT_STATUSES.map(s => <option key={s}>{s}</option>)}</Select></Field>
            <Field label="Repair action taken"><input value={f.action} onChange={set('action')} placeholder="e.g. Replaced power cable" /></Field>
            <Field label="Progress note"><input value={f.note} onChange={set('note')} /></Field>
            <Field label="Resolution notes" className="full"><textarea rows="2" value={f.resolutionNotes} onChange={set('resolutionNotes')} placeholder="Required (10+ characters) when resolving or closing" /></Field>
          </form>
        </details>
        {err && <p className="error" role="alert">{err}</p>}
      </>}
    </Modal>
  );
}
