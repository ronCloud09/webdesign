import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { qs, fmt, fmtDT, wsName, CATEGORIES, REPORT_STATUSES, URGENCY } from '../api';
import { useApi, useFilters, State, Pager, ReportBadge, UrgencyBadge, StatusBadge, Field } from '../ui.jsx';
import { useAuth, isStaff } from '../auth.jsx';
import { useRoom, RoomSelector, ScopeNote } from '../room.jsx';
import { useReport } from '../report.jsx';
import ExportButton from '../ExportButton.jsx';
import ReportDetailModal from '../components/ReportDetailModal.jsx';

export default function Reports() {
  const { user } = useAuth(), loc = useLocation(), R = useRoom(), openReport = useReport(), [f, set, clear] = useFilters(), staff = isStaff(user);
  const params = { ...f, ...R.params, limit: f.limit || 12 };
  const { data, loading, error } = useApi(user ? '/reports' + qs(params) : null), techs = useApi(staff ? '/users/technicians' : null);
  const [openId, setOpenId] = useState(null);
  // Recent-activity panels (moved here from the dashboard); they follow the selected floor / room
  const scope = qs(R.params), sum = useApi(user ? '/dashboard/summary' + scope : null), recent = useApi(user ? '/reports' + qs({ ...R.params, limit: 6 }) : null), act = useApi(staff ? '/dashboard/activity' + scope : null);
  const current = data?.data.find(r => r._id === openId);
  useEffect(() => { if (openId && data && !current) setOpenId(null); }, [data]);
  if (!user) return <Navigate to="/login" state={{ from: loc }} />;
  const input = k => ({ value: f[k] || '', onChange: e => set({ [k]: e.target.value }) });
  return (
    <>
      <div className="page-head"><div><h1>{staff ? 'Reports' : 'My reports'}</h1><ScopeNote what="Reports for equipment in" /></div>
        <span className="row wrap"><button className="btn" onClick={() => openReport()}>Report an issue</button>{user.role === 'admin' && <ExportButton type="reports" params={params} label="Export reports (CSV)" />}</span></div>
      <section className="card" aria-label="Room filter"><RoomSelector allowAll /></section>
      <section className="card filters" aria-label="Filters">
        <Field label="Search" className="wide"><input type="search" placeholder="Reference number, asset tag or equipment" {...input('q')} /></Field>
        <Field label="Status"><select value={f.active ? 'active' : f.status || ''} onChange={e => e.target.value === 'active' ? set({ active: '1', status: '' }) : set({ active: '', status: e.target.value })}><option value="">All statuses</option><option value="active">Unresolved only</option>{REPORT_STATUSES.map(s => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Urgency"><select {...input('urgency')}><option value="">All</option>{URGENCY.map(s => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Equipment category"><select {...input('category')}><option value="">All</option>{CATEGORIES.map(s => <option key={s}>{s}</option>)}</select></Field>
        <Field label="From"><input type="date" {...input('from')} /></Field>
        <Field label="To"><input type="date" {...input('to')} /></Field>
        {user.role === 'technician' && <label className="check"><input type="checkbox" checked={f.mine === '1'} onChange={e => set({ mine: e.target.checked ? '1' : '' })} /> My assigned tasks only</label>}
        <div className="field"><span aria-hidden="true">&nbsp;</span><button className="btn secondary" onClick={clear}>Clear filters</button></div>
      </section>
      <State loading={loading} error={error} empty={data && !data.data.length && 'No reports match the current room and filters.'}>
        {data && <>
          <div className="table-wrap"><table className="rtable"><thead><tr><th>Reference</th><th>Equipment</th><th>Room</th><th>Issue</th><th>Urgency</th><th>Technician</th><th>Status</th><th>Date</th><th><span className="sr">Actions</span></th></tr></thead><tbody>
            {data.data.map(r => { const e = r.equipmentId; return <tr key={r._id}>
              <td data-label="Reference"><b>{r.refNo}</b></td>
              <td data-label="Equipment">{e ? <><Link to={'/equipment/' + e._id}>{wsName(e)}</Link><div className="muted small">{e.assetTag}</div></> : 'Removed equipment'}</td>
              <td data-label="Room">{e?.room || '-'}</td><td data-label="Issue">{r.issueCategory}<div className="muted small">{r.issueType}</div></td>
              <td data-label="Urgency"><UrgencyBadge urgency={r.urgency} /></td><td data-label="Technician">{r.assignedTo?.fullName || <span className="muted">Unassigned</span>}</td>
              <td data-label="Status"><ReportBadge status={r.status} /></td><td data-label="Date">{fmt(r.reportDate)}</td>
              <td className="actions"><button className="btn secondary sm" onClick={() => setOpenId(r._id)}>{staff ? 'Details and actions' : 'Details'}<span className="sr"> for {r.refNo}</span></button></td></tr>; })}
          </tbody></table></div>
          <Pager {...data} onPage={p => set({ page: String(p) })} />
        </>}
      </State>
      <div className="grid2">
        <section className="card"><h2>Recently updated equipment</h2>
          <State loading={sum.loading} error={sum.error} empty={sum.data && !sum.data.recentEquipment.length && 'No equipment yet.'}><ul className="list">{sum.data?.recentEquipment.map(e => <li key={e._id}><Link to={'/equipment/' + e._id}>{wsName(e)} · {e.assetTag}</Link> <StatusBadge status={e.status} /> <small className="muted">{fmtDT(e.updatedAt)}</small></li>)}</ul></State>
        </section>
        <section className="card"><h2>Recent issue reports</h2>
          <State loading={recent.loading} error={recent.error} empty={recent.data && !recent.data.data.length && 'No reports in this scope.'}>
            <ul className="list">{recent.data?.data.map(r => <li key={r._id}><b>{r.refNo}</b> {r.equipmentId ? `${wsName(r.equipmentId)} (${r.equipmentId.assetTag})` : 'Removed equipment'} <UrgencyBadge urgency={r.urgency} /> <ReportBadge status={r.status} /></li>)}</ul></State>
        </section>
      </div>
      {staff && <section className="card"><h2>Recent activity</h2>
        <State loading={act.loading} error={act.error} empty={act.data && !act.data.length && 'No activity in this scope.'}>
          <ul className="list">{act.data?.map(a => <li key={a._id}><b>{a.refNo}</b> {a.status}: {a.note} <small className="muted">{a.by}, {fmtDT(a.at)}</small></li>)}</ul></State>
      </section>}
      {current && <ReportDetailModal r={current} user={user} techs={techs.data || []} onClose={() => setOpenId(null)} />}
    </>
  );
}
