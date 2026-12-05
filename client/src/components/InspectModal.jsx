import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDT, ISSUE_CATEGORIES, URGENCY, INSPECTION_DAYS, roomWs } from '../api';
import { Field, Modal, State, StatusBadge, useApi, useBump } from '../ui.jsx';
import { Icon } from '../icons.jsx';
import Select from './Select.jsx';

// Routine inspection form (formerly its own page). Checklist comes from the server per equipment category.
// Each line is a Pass / Fail / Not Applicable picker and the header tracks how many are answered, so a 20-item check-in is quick.
const PICKS = ['Pass', 'Fail', 'Not Applicable'];
const pickClass = v => (v === 'Pass' ? 'pass' : v === 'Fail' ? 'fail' : 'na');

export default function InspectModal({ equipment, onClose, onDone }) {
  const bump = useBump(), list = useApi(`/inspections/checklist/${encodeURIComponent(equipment.type)}`);
  const [res, setRes] = useState({}), [remarks, setRemarks] = useState(''), [mk, setMk] = useState(true), [rep, setRep] = useState({ issueCategory: 'Malfunctioning', urgency: 'Medium', description: '' });
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(null);
  const items = list.data || [], failed = items.filter(l => res[l] === 'Fail'), answered = items.filter(l => res[l]).length, complete = items.length > 0 && answered === items.length;
  const submit = async e => {
    e.preventDefault(); if (busy) return; setErr('');
    const missing = items.filter(l => !res[l]);
    if (missing.length) return setErr(`Please answer every item (${missing.length} remaining).`);
    setBusy(true);
    try {
      const body = { equipmentId: equipment._id, remarks, items: items.map(label => ({ label, result: res[label] })) };
      if (failed.length && mk) body.createReport = { ...rep, issueType: 'Failed inspection', description: rep.description.trim() || `Failed inspection items: ${failed.join('; ')}.` };
      const r = await api('/inspections', { method: 'POST', body });
      bump(); onDone?.(); setBusy(false);
      setDone({ inspection: r.inspection, report: r.report });   // confirm the result here, not with a passing toast
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };
  if (done) {
    const failedItems = done.inspection.items.filter(i => i.result === 'Fail');
    return (
      <Modal title="Inspection saved" size="lg" onClose={onClose} footer={<button className="btn" onClick={onClose}>Done</button>}>
        <section className={'inspect-done' + (done.inspection.overall === 'Fail' ? ' fail' : '')}>
          <div className="inspect-done-mark"><Icon name={done.inspection.overall === 'Fail' ? 'alert' : 'check'} size={26} /></div>
          <h3>{done.inspection.overall === 'Fail' ? 'Inspection complete — issues found' : 'Inspection complete — passed'}</h3>
          <p className="muted">{equipment.workstation ? `PC ${equipment.workstation}` : equipment.name} · {equipment.assetTag} · {roomWs(equipment)}</p>
          <dl className="kv inspect-facts">
            <div><dt>Result</dt><dd>{done.inspection.overall}</dd></div>
            <div><dt>Inspected</dt><dd>{fmtDT(done.inspection.createdAt)}</dd></div>
            <div><dt>Failed items</dt><dd>{failedItems.length || 'None'}</dd></div>
            <div><dt>Issue report</dt><dd>{done.report ? <Link to={'/reports?q=' + done.report.refNo} onClick={onClose}>{done.report.refNo}</Link> : 'Not created'}</dd></div>
          </dl>
          {failedItems.length > 0 && <ul className="chips inspect-fail-list">{failedItems.map(i => <li key={i.label} className="badge st-needs-attention">{i.label}</li>)}</ul>}
          <p className="muted small">{done.inspection.overall === 'Fail'
            ? `The unit is marked Needs Attention${done.report ? ` and ${done.report.refNo} is waiting for a technician` : ''}.`
            : 'The unit stays Working until a report or a later inspection says otherwise.'}</p>
          <p className="muted small">Next routine inspection is due in {INSPECTION_DAYS} days.</p>
        </section>
      </Modal>);
  }
  return (
    <Modal title="Start inspection" size="lg" busy={busy} onClose={onClose}
      footer={<><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn" form="inspect-form" disabled={busy || list.loading}>{busy ? 'Saving…' : 'Save inspection'}</button></>}>
      <div className="inspect-head">
        <div className="inspect-eq">
          <b>{equipment.workstation ? `PC ${equipment.workstation}` : equipment.name}</b>
          <span className="muted small">{equipment.assetTag} · {roomWs(equipment)} · {equipment.type}</span>
        </div>
        <StatusBadge status={equipment.status || 'Working'} icon />
      </div>
      <p className="muted small">Mark each item Pass, Fail or Not Applicable. Failed items can open a report for a technician in the same step.</p>
      <State loading={list.loading} error={list.error}>
        <form id="inspect-form" onSubmit={submit} noValidate className="stack">
          <div className={'inspect-progress' + (complete ? ' done' : '')}>
            <div className="inspect-bar" role="progressbar" aria-valuemin="0" aria-valuemax={items.length} aria-valuenow={answered} aria-label={`${answered} of ${items.length} items answered`}><i style={{ width: `${items.length ? (answered / items.length) * 100 : 0}%` }} /></div>
            <span>{answered} of {items.length} answered</span>
            {complete && <span className={'badge ' + (failed.length ? 'st-needs-attention' : 'st-working')}>Overall: {failed.length ? 'Fail' : 'Pass'}</span>}
          </div>
          <div className="inspect-list">
            {items.map((l, i) => (
              <div key={l} role="group" aria-labelledby={`ci-${i}`} className={'ci' + (res[l] === 'Fail' ? ' is-fail' : '')}>
                <p className="ci-label" id={`ci-${i}`}><span className="ci-n" aria-hidden="true">{i + 1}</span>{l}</p>
                <div className="ci-pick">
                  {PICKS.map(v => (
                    <label key={v} className={`ci-opt ${pickClass(v)}${res[l] === v ? ' on' : ''}`}>
                      <input type="radio" name={l} checked={res[l] === v} onChange={() => setRes({ ...res, [l]: v })} />
                      {v === 'Not Applicable' ? <>N/A<span className="sr"> (Not Applicable)</span></> : v}
                      <span className="sr">: {l}</span>
                    </label>))}
                </div>
              </div>))}
          </div>
          <Field label="Remarks and observations"><textarea rows="3" value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Anything the checklist does not cover" /></Field>
          {failed.length > 0 && <section className="inspect-found">
            <h3>Issues found ({failed.length})</h3>
            <ul className="chips">{failed.map(l => <li key={l} className="badge st-needs-attention">{l}</li>)}</ul>
            <label className="check"><input type="checkbox" checked={mk} onChange={e => setMk(e.target.checked)} /> Create an issue report for this inspection</label>
            {mk && <div className="form-grid">
              <Field label="Issue category"><Select value={rep.issueCategory} onChange={e => setRep({ ...rep, issueCategory: e.target.value })}>{ISSUE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Urgency"><Select value={rep.urgency} onChange={e => setRep({ ...rep, urgency: e.target.value })}>{URGENCY.map(c => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Description (optional, defaults to the failed items)" className="full"><textarea rows="2" value={rep.description} onChange={e => setRep({ ...rep, description: e.target.value })} /></Field>
            </div>}
          </section>}
          {err && <p className="error" role="alert">{err}</p>}
        </form>
      </State>
    </Modal>
  );
}
