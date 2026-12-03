import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, ISSUE_CATEGORIES, SYMPTOMS, URGENCY, roomWs } from './api';
import { Field, Modal, StatusBadge, useApi, useBump, useToast } from './ui.jsx';
import { useAuth } from './auth.jsx';
import { useRoom } from './room.jsx';

// One report dialog for the whole app. Any page calls openReport(equipmentId?) - it never navigates away from the current page.
const ReportCtx = createContext(() => {});
export const useReport = () => useContext(ReportCtx);

export function ReportProvider({ children }) {
  const { user } = useAuth(), nav = useNavigate(), loc = useLocation(), [target, setTarget] = useState(null);
  const open = useCallback((equipmentId = '') => {
    if (!user) return nav('/login', { state: { from: loc, openReport: equipmentId } });   // log in first, then the dialog opens on the same page
    setTarget({ equipmentId });
  }, [user, loc, nav]);
  // Returning from the login page (or from the old /reports/new link) with a pending report
  useEffect(() => {
    if (user && loc.state && loc.state.openReport !== undefined) { setTarget({ equipmentId: loc.state.openReport || '' }); nav(loc.pathname + loc.search, { replace: true, state: null }); }
  }, [user, loc.state]);
  return <ReportCtx.Provider value={open}>{children}{target && <ReportModal equipmentId={target.equipmentId} onClose={() => setTarget(null)} />}</ReportCtx.Provider>;
}

function ReportModal({ equipmentId, onClose }) {
  const toast = useToast(), bump = useBump(), R = useRoom(), busyRef = useRef(false);
  const [eqId, setEqId] = useState(equipmentId), [picking, setPicking] = useState(!equipmentId), [pickRoom, setPickRoom] = useState(R.room || R.lastRoom || R.rooms[0]?.room || '');
  const one = useApi(eqId ? `/equipment/${eqId}` : null), list = useApi(picking && pickRoom ? `/equipment/all?room=${encodeURIComponent(pickRoom)}` : null);
  const blank = { issueCategory: '', issueType: '', urgency: 'Medium', description: '' };
  const [f, setF] = useState(blank), [file, setFile] = useState(null), [preview, setPreview] = useState(''), [errs, setErrs] = useState({}), [busy, setBusy] = useState(false), [fail, setFail] = useState(''), [done, setDone] = useState(null);
  useEffect(() => { if (!file) return setPreview(''); const u = URL.createObjectURL(file); setPreview(u); return () => URL.revokeObjectURL(u); }, [file]);
  const eq = one.data, symptoms = [...(SYMPTOMS[eq?.type] || []), 'Other'];
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const choose = id => { setEqId(id); setF(x => ({ ...x, issueType: '' })); setErrs(x => ({ ...x, equipmentId: '' })); if (id) setPicking(false); };
  const pickFile = e => {
    const x = e.target.files[0]; if (!x) return;
    if (x.size > 5 * 1024 * 1024) { setErrs({ ...errs, photo: 'Photo must be 5 MB or smaller.' }); e.target.value = ''; return; }
    setErrs({ ...errs, photo: '' }); setFile(x);
  };
  const submit = async e => {
    e.preventDefault(); if (busyRef.current) return;               // blocks double submission
    const v = {};
    if (!eqId) v.equipmentId = 'Select the equipment.';
    if (!f.issueCategory) v.issueCategory = 'Select an issue category.';
    if (!f.issueType) v.issueType = 'Select a symptom.';
    if (f.description.trim().length < 10) v.description = 'Describe the problem in at least 10 characters.';
    setErrs(v); setFail('');
    if (Object.keys(v).length) return;
    busyRef.current = true; setBusy(true);
    const fd = new FormData(); Object.entries({ ...f, equipmentId: eqId }).forEach(([k, val]) => fd.append(k, val)); if (file) fd.append('photo', file);
    try { const r = await api('/reports', { method: 'POST', form: fd }); setDone(r); bump(); toast(`Report ${r.refNo} submitted`); }
    catch (er) { setFail(er.message); }                              // entered values are kept on failure
    busyRef.current = false; setBusy(false);
  };
  if (done) return (
    <Modal title="Report submitted" size="sm" onClose={onClose} footer={<><button className="btn secondary" onClick={() => { setDone(null); setF(blank); setFile(null); }}>Report another issue</button><button className="btn" onClick={onClose} data-autofocus>Done</button></>}>
      <div role="status"><p>Your reference number is <b className="refno">{done.refNo}</b>.</p><p className="muted">Keep it to follow up on the repair. The equipment status and the lab map have been refreshed.</p></div>
    </Modal>);
  return (
    <Modal title="Report an Issue" size="lg" busy={busy} onClose={onClose}
      footer={<><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn" form="report-form" disabled={busy}>{busy ? 'Submitting…' : 'Submit report'}</button></>}>
      <form id="report-form" onSubmit={submit} className="form-grid" noValidate>
        <div className="full">
          {eqId && !picking ? (
            <div className="eq-summary"><div><span className="muted small">Equipment</span>
              {one.loading ? <p>Loading…</p> : one.error ? <p className="error" role="alert">{one.error}</p> : eq && <p><b>{eq.workstation ? `PC ${eq.workstation}` : eq.name}</b> · {eq.assetTag} · {roomWs(eq)} <StatusBadge status={eq.status} /></p>}</div>
              <button type="button" className="btn secondary sm" onClick={() => setPicking(true)}>Change equipment</button></div>
          ) : (
            <div className="form-grid"><Field label="Room" required><select value={pickRoom} onChange={e => { setPickRoom(e.target.value); choose(''); }}>{R.rooms.map(r => <option key={r.room}>{r.room}</option>)}</select></Field>
              <Field label="Equipment" required error={errs.equipmentId}><select value={eqId} onChange={e => choose(e.target.value)} disabled={!list.data}><option value="">{list.loading ? 'Loading equipment…' : 'Select equipment'}</option>{list.data?.map(x => <option key={x._id} value={x._id}>{x.workstation ? `PC ${x.workstation}` : x.name} ({x.assetTag}){x.status !== 'Working' ? ` - ${x.status}` : ''}</option>)}</select></Field></div>)}
        </div>
        <Field label="Issue category" required error={errs.issueCategory}><select value={f.issueCategory} onChange={set('issueCategory')}><option value="">Select category</option>{ISSUE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Specific symptom" required error={errs.issueType}><select value={f.issueType} onChange={set('issueType')} disabled={!eq || eq._id !== eqId}><option value="">{eq ? 'Select symptom' : 'Select equipment first'}</option>{eq && symptoms.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Urgency" required><select value={f.urgency} onChange={set('urgency')}>{URGENCY.map(c => <option key={c}>{c}</option>)}</select></Field>
        <div className="muted small field-note">Fields marked * are required.</div>
        <Field label="Description" required error={errs.description} className="full" hint={`${f.description.length}/1000`}><textarea rows="4" maxLength="1000" value={f.description} onChange={set('description')} /></Field>
        <Field label="Photo (optional, up to 5 MB)" error={errs.photo} className="full">
          {!file && <input type="file" accept="image/*" onChange={pickFile} />}
          {file && <div className="preview"><img src={preview} alt="Selected attachment preview" /><button type="button" className="btn secondary sm" onClick={() => setFile(null)}>Remove photo</button></div>}
        </Field>
        {fail && <p className="error full" role="alert">Could not submit: {fail}. Your entries are kept; please try again.</p>}
      </form>
    </Modal>
  );
}
