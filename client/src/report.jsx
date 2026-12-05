import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, ISSUE_CATEGORIES, SYMPTOMS, URGENCY } from './api';
import { Icon } from './icons.jsx';
import { Field, Modal, StatusBadge, useApi, useBump, useFocusFirstError, useToast } from './ui.jsx';
import { useAuth } from './auth.jsx';
import { useRoom } from './room.jsx';
import Select from './components/Select.jsx';

// One report dialog for the whole app. Any page calls openReport(equipmentId?) - it never navigates away from the current page.
const ReportCtx = createContext(() => {});
export const useReport = () => useContext(ReportCtx);

export function ReportProvider({ children }) {
  const { user } = useAuth(), nav = useNavigate(), loc = useLocation(), [target, setTarget] = useState(null);
  const open = useCallback((equipmentId = '') => {
    if (!user) return nav('/login', { state: { from: loc, openReport: equipmentId } });   // log in first, then the dialog opens on the same page
    setTarget({ equipmentId });
  }, [user, loc, nav]);
  // Returning from the login page with a report the visitor asked for before signing in
  useEffect(() => {
    if (user && loc.state && loc.state.openReport !== undefined) { setTarget({ equipmentId: loc.state.openReport || '' }); nav(loc.pathname + loc.search, { replace: true, state: null }); }
  }, [user, loc.state]);
  return <ReportCtx.Provider value={open}>{children}{target && <ReportModal equipmentId={target.equipmentId} onClose={() => setTarget(null)} />}</ReportCtx.Provider>;
}

function ReportModal({ equipmentId, onClose }) {
  const toast = useToast(), bump = useBump(), R = useRoom(), busyRef = useRef(false), fileInput = useRef();
  const start = R.rooms.find(r => r.room === (R.room || R.lastRoom)) || R.rooms[0] || null, floors = R.floors.length ? R.floors : [1, 2, 3, 4];
  const [eqId, setEqId] = useState(equipmentId), [picking, setPicking] = useState(!equipmentId);
  const [pickFloor, setPickFloor] = useState(start?.floor || floors[0]), [pickRoom, setPickRoom] = useState(start?.room || '');
  const floorRooms = useMemo(() => R.rooms.filter(r => r.floor === pickFloor), [R.rooms, pickFloor]);
  // A room is always chosen from the floor above it, so the equipment list never mixes rooms
  useEffect(() => { if (floorRooms.length && !floorRooms.some(r => r.room === pickRoom)) setPickRoom(floorRooms[0].room); }, [floorRooms]);
  const one = useApi(eqId ? `/equipment/${eqId}` : null), list = useApi(picking && pickRoom ? `/equipment/all?room=${encodeURIComponent(pickRoom)}` : null);
  const blank = { issueCategory: '', issueType: '', urgency: 'Medium', description: '' };
  const [f, setF] = useState(blank), [file, setFile] = useState(null), [preview, setPreview] = useState(''), [errs, setErrs] = useState({}), [busy, setBusy] = useState(false), [fail, setFail] = useState(''), [done, setDone] = useState(null);
  useEffect(() => { if (!file) return setPreview(''); const u = URL.createObjectURL(file); setPreview(u); return () => URL.revokeObjectURL(u); }, [file]);
  useFocusFirstError(errs);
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
              {one.loading ? <p>Loading…</p> : one.error ? <p className="error" role="alert">{one.error}</p> : eq && <p><b>{eq.workstation ? `PC ${eq.workstation}` : eq.name}</b> · {eq.assetTag} <StatusBadge status={eq.status} /></p>}</div>
              <button type="button" className="btn secondary sm" onClick={() => setPicking(true)}>Change equipment</button></div>
          ) : (
            <div className="form-grid">
              <Field label="Floor" required><Select value={pickFloor} onChange={e => { setPickFloor(Number(e.target.value)); choose(''); }}>{floors.map(f => <option key={f} value={f}>Floor {f}</option>)}</Select></Field>
              <Field label="Room" required><Select value={pickRoom} onChange={e => { setPickRoom(e.target.value); choose(''); }}>{floorRooms.map(r => <option key={r.room} value={r.room}>{r.room}</option>)}</Select></Field>
              <Field label="Equipment" required error={errs.equipmentId}><Select aria-invalid={!!errs.equipmentId} value={eqId} onChange={e => choose(e.target.value)} disabled={!list.data}><option value="">{list.loading ? 'Loading equipment…' : 'Select equipment'}</option>{list.data?.map(x => <option key={x._id} value={x._id}>{x.workstation ? `PC ${x.workstation}` : x.name} ({x.assetTag}){x.status !== 'Working' ? ` - ${x.status}` : ''}</option>)}</Select></Field>
            </div>)}
        </div>
        <Field label="Issue category" required error={errs.issueCategory}><Select aria-invalid={!!errs.issueCategory} value={f.issueCategory} onChange={set('issueCategory')}><option value="">Select category</option>{ISSUE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Specific symptom" required error={errs.issueType}><Select aria-invalid={!!errs.issueType} value={f.issueType} onChange={set('issueType')} disabled={!eq || eq._id !== eqId}><option value="">{eq ? 'Select symptom' : 'Select equipment first'}</option>{eq && symptoms.map(c => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Urgency" required><Select value={f.urgency} onChange={set('urgency')}>{URGENCY.map(c => <option key={c}>{c}</option>)}</Select></Field>
        <div className="muted small field-note">Fields marked * are required.</div>
        <Field label="Description" required error={errs.description} className="full" hint={`${f.description.length}/1000`}><textarea rows="4" maxLength="1000" aria-invalid={!!errs.description} value={f.description} onChange={set('description')} /></Field>
        <div className="field full"><span>Photo (optional, up to 5 MB)</span>
          <div className={'attach' + (file ? ' has-file' : '')}>
            <input ref={fileInput} type="file" accept="image/*" onChange={pickFile} />
            {file ? <img className="attach-thumb" src={preview} alt="Selected attachment preview" /> : <span className="attach-icon" aria-hidden="true"><Icon name="image" size={20} /></span>}
            <div className="attach-info"><b>{file ? file.name : 'No photo attached'}</b><small className="muted">{file ? `${Math.max(1, Math.round(file.size / 1024))} KB · ${(file.type || 'image').replace('image/', '').toUpperCase()}` : 'PNG, JPG or WebP · up to 5 MB'}</small></div>
            {file ? <button type="button" className="btn secondary sm" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ''; }}>Remove</button>
              : <button type="button" className="btn secondary sm" onClick={() => fileInput.current?.click()}>Choose photo</button>}
          </div>
          {errs.photo && <small className="error" role="alert">{errs.photo}</small>}
        </div>
        {fail && <p className="error full" role="alert">Could not submit: {fail}. Your entries are kept; please try again.</p>}
      </form>
    </Modal>
  );
}
