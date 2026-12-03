import { useState } from 'react';
import { api, ISSUE_CATEGORIES, URGENCY, roomWs } from '../api';
import { Field, Modal, State, useApi, useBump, useToast } from '../ui.jsx';

// Routine inspection form (formerly its own page). Checklist comes from the server per equipment category.
export default function InspectModal({ equipment, onClose, onDone }) {
  const toast = useToast(), bump = useBump(), list = useApi(`/inspections/checklist/${encodeURIComponent(equipment.type)}`);
  const [res, setRes] = useState({}), [remarks, setRemarks] = useState(''), [mk, setMk] = useState(true), [rep, setRep] = useState({ issueCategory: 'Malfunctioning', urgency: 'Medium', description: '' });
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const items = list.data || [], failed = items.filter(l => res[l] === 'Fail');
  const submit = async e => {
    e.preventDefault(); if (busy) return; setErr('');
    const missing = items.filter(l => !res[l]);
    if (missing.length) return setErr(`Please answer every item (${missing.length} remaining).`);
    setBusy(true);
    try {
      const body = { equipmentId: equipment._id, remarks, items: items.map(label => ({ label, result: res[label] })) };
      if (failed.length && mk) body.createReport = { ...rep, issueType: 'Failed inspection', description: rep.description.trim() || `Failed inspection items: ${failed.join('; ')}.` };
      const r = await api('/inspections', { method: 'POST', body });
      toast(`Inspection saved: ${r.inspection.overall}${r.report ? `. Report ${r.report.refNo} created.` : ''}`);
      bump(); onDone?.(); onClose();
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };
  return (
    <Modal title={`Inspect ${equipment.workstation ? `PC ${equipment.workstation}` : equipment.name}`} size="lg" busy={busy} onClose={onClose}
      footer={<><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn" form="inspect-form" disabled={busy || list.loading}>{busy ? 'Saving…' : 'Save inspection'}</button></>}>
      <p className="muted">{equipment.assetTag} · {roomWs(equipment)} · {equipment.type}. Mark each item Pass, Fail or Not Applicable.</p>
      <State loading={list.loading} error={list.error}>
        <form id="inspect-form" onSubmit={submit} noValidate className="stack">
          {items.map(l => (
            <fieldset key={l} className="check-item"><legend>{l} <b aria-hidden="true">*</b></legend>
              {['Pass', 'Fail', 'Not Applicable'].map(v => <label key={v} className="radio"><input type="radio" name={l} checked={res[l] === v} onChange={() => setRes({ ...res, [l]: v })} />{v}</label>)}
            </fieldset>))}
          <Field label="Remarks and observations"><textarea rows="3" value={remarks} onChange={e => setRemarks(e.target.value)} /></Field>
          {failed.length > 0 && <section className="panel"><h3>Issues found</h3>
            <p>Failed: {failed.join('; ')}</p>
            <label className="check"><input type="checkbox" checked={mk} onChange={e => setMk(e.target.checked)} /> Create an issue report for this inspection</label>
            {mk && <div className="form-grid">
              <Field label="Issue category"><select value={rep.issueCategory} onChange={e => setRep({ ...rep, issueCategory: e.target.value })}>{ISSUE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Urgency"><select value={rep.urgency} onChange={e => setRep({ ...rep, urgency: e.target.value })}>{URGENCY.map(c => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Description (optional, defaults to the failed items)" className="full"><textarea rows="2" value={rep.description} onChange={e => setRep({ ...rep, description: e.target.value })} /></Field></div>}
          </section>}
          {err && <p className="error" role="alert">{err}</p>}
        </form>
      </State>
    </Modal>
  );
}
