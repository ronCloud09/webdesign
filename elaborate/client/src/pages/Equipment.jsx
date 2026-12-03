import { Link } from 'react-router-dom';
import { qs, fmt, wsName, CATEGORIES, STATUSES } from '../api';
import { useApi, useFilters, State, Pager, StatusBadge, Field } from '../ui.jsx';
import { useAuth } from '../auth.jsx';
import { useRoom, RoomSelector, ScopeNote } from '../room.jsx';
import { useReport } from '../report.jsx';
import ExportButton from '../ExportButton.jsx';

export default function Equipment() {
  const { user } = useAuth(), R = useRoom(), openReport = useReport(), [f, set, clear] = useFilters();
  const params = { ...f, ...R.params, limit: 10 };
  const { data, loading, error } = useApi('/equipment' + qs(params));
  const input = k => ({ value: f[k] || '', onChange: e => set({ [k]: e.target.value }) });
  return (
    <>
      <div className="page-head"><div><h1>Equipment</h1><ScopeNote what="Listing equipment in" /></div>{user?.role === 'admin' && <ExportButton type="equipment" params={params} label="Export equipment (CSV)" />}</div>
      <section className="card" aria-label="Room filter"><RoomSelector allowAll /></section>
      <section className="card filters" aria-label="Filters">
        <Field label="Search" className="wide"><input type="search" placeholder="PC 1, asset tag (CCL102-PC01), name, brand…" {...input('search')} /></Field>
        <Field label="Category"><select {...input('type')}><option value="">All categories</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Status"><select {...input('status')}><option value="">All statuses</option>{STATUSES.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Inspection"><select {...input('inspection')}><option value="">Any</option><option value="awaiting">Awaiting inspection</option><option value="inspected">Recently inspected</option><option value="never">Never inspected</option></select></Field>
        <Field label="Sort by"><select {...input('sort')}><option value="">Asset tag</option><option value="room workstation">Room and workstation</option><option value="name">Name</option><option value="status">Status</option><option value="-dateAdded">Date registered (newest)</option><option value="-lastReported">Last reported</option></select></Field>
        <div className="field"><span aria-hidden="true">&nbsp;</span><button className="btn secondary" onClick={clear}>Clear filters</button></div>
      </section>
      <State loading={loading} error={error} empty={data && !data.data.length && 'No equipment matches the current room and filters.'}>
        {data && <>
          <div className="table-wrap"><table className="rtable"><thead><tr><th>Name</th><th>Asset tag</th><th>Category</th><th>Room</th><th>Status</th><th>Last inspection</th><th>Last reported</th><th><span className="sr">Actions</span></th></tr></thead><tbody>
            {data.data.map(e => <tr key={e._id}>
              <td data-label="Name"><b>{wsName(e)}</b>{e.workstation > 0 && e.type !== 'Desktop PC' && <small className="muted"> ({e.name})</small>}{e.archived && <small className="muted"> (retired)</small>}</td>
              <td data-label="Asset tag">{e.assetTag}</td><td data-label="Category">{e.type}</td><td data-label="Room">{e.room}</td>
              <td data-label="Status"><StatusBadge status={e.status} /></td><td data-label="Last inspection">{fmt(e.lastInspection)}</td><td data-label="Last reported">{fmt(e.lastReported)}</td>
              <td className="actions"><Link className="btn secondary sm" to={'/equipment/' + e._id}>View<span className="sr"> {e.assetTag}</span></Link>{!e.archived && <button className="btn secondary sm" onClick={() => openReport(e._id)}>Report issue<span className="sr"> for {e.assetTag}</span></button>}</td></tr>)}
          </tbody></table></div>
          <Pager {...data} onPage={p => set({ page: String(p) })} />
        </>}
      </State>
    </>
  );
}
