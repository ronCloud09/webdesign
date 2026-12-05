import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { qs, fmt, wsName, CATEGORIES, REPORT_STATUSES, URGENCY } from '../api';
import { useApi, useFilters, State, Pager, ReportBadge, UrgencyBadge, Field, FilterChips, chipLabel } from '../ui.jsx';
import { Icon } from '../icons.jsx';
import { useAuth, isStaff } from '../auth.jsx';
import { useRoom, RoomSelector, ScopeNote } from '../room.jsx';
import ExportButton from '../ExportButton.jsx';
import ReportDetailModal from '../components/ReportDetailModal.jsx';
import Select from '../components/Select.jsx';

// One page, one job: reports are listed, filtered and opened here. New reports are raised from the Lab Map.
export default function Reports() {
  const { user } = useAuth(), loc = useLocation(), R = useRoom(), [f, set, clear] = useFilters(), staff = isStaff(user);
  const params = { ...f, ...R.params, limit: f.limit || 12 };
  const { data, loading, error } = useApi(user ? '/reports' + qs(params) : null), techs = useApi(staff ? '/users/technicians' : null);
  const [openId, setOpenId] = useState(null);
  const current = data?.data.find(r => r._id === openId);
  useEffect(() => { if (openId && data && !current) setOpenId(null); }, [data]);
  if (!user) return <Navigate to="/login" state={{ from: loc }} />;
  const input = k => ({ value: f[k] || '', onChange: e => set({ [k]: e.target.value }) });
  // Everything the list is currently narrowed by, each removable without reopening the controls
  const chips = [
    f.q && { key: 'q', label: `Search: “${f.q}”`, onRemove: () => set({ q: '' }) },
    (f.active === '1' || f.status) && { key: 'status', label: f.active === '1' ? 'Unresolved only' : chipLabel(f.status, 'Status: '), onRemove: () => set({ active: '', status: '' }) },
    f.urgency && { key: 'urgency', label: chipLabel(f.urgency, 'Urgency: '), onRemove: () => set({ urgency: '' }) },
    f.category && { key: 'category', label: chipLabel(f.category, 'Category: '), onRemove: () => set({ category: '' }) },
    (f.from || f.to) && { key: 'dates', label: 'Date: ' + [f.from && fmt(f.from), f.to && fmt(f.to)].filter(Boolean).join(' – '), onRemove: () => set({ from: '', to: '' }) }
  ].filter(Boolean);
  return (
    <>
      <div className="page-head"><div><h1>Reports</h1><ScopeNote what="Reports for equipment in" /></div>
        {user.role === 'admin' && <ExportButton type="reports" params={params} label="Export reports (CSV)" />}</div>
      <section className="card" aria-label="Room filter"><RoomSelector allowAll /></section>
      <section className="card filters" aria-label="Filters">
        <Field label="Search" className="wide"><span className="search-box"><Icon name="search" size={16} /><input type="search" placeholder="REP-00001, CCL102-PC01 or a name…" aria-label="Search reports" {...input('q')} /></span></Field>
        <Field label="Status"><Select value={f.active ? 'active' : f.status || ''} onChange={e => e.target.value === 'active' ? set({ active: '1', status: '' }) : set({ active: '', status: e.target.value })}><option value="">All statuses</option><option value="active">Unresolved only</option>{REPORT_STATUSES.map(s => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Urgency"><Select {...input('urgency')}><option value="">All</option>{URGENCY.map(s => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Equipment category"><Select {...input('category')}><option value="">All</option>{CATEGORIES.map(s => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="From"><input type="date" {...input('from')} /></Field>
        <Field label="To"><input type="date" {...input('to')} /></Field>
        <div className="filters-foot">
          <FilterChips items={chips} />
          {user.role === 'technician' && <label className="check"><input type="checkbox" checked={f.mine === '1'} onChange={e => set({ mine: e.target.checked ? '1' : '' })} /> My assigned tasks only</label>}
          <button className="btn secondary" onClick={clear} disabled={!Object.keys(f).length}>Clear filters</button>
        </div>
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
              <td className="actions"><button className="btn secondary sm" onClick={() => setOpenId(r._id)}>View details<span className="sr"> for {r.refNo}</span></button></td></tr>; })}
          </tbody></table></div>
          <Pager {...data} onPage={p => set({ page: String(p) })} />
        </>}
      </State>
      {current && <ReportDetailModal r={current} user={user} techs={techs.data || []} onClose={() => setOpenId(null)} />}
    </>
  );
}
