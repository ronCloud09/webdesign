import { useState } from 'react';
import { Link } from 'react-router-dom';
import { qs, fmt, wsName, CATEGORIES, STATUSES, inspectedRecently } from '../api';
import { useApi, useFilters, State, Pager, StatusBadge, Field, FilterChips, chipLabel } from '../ui.jsx';
import { Icon } from '../icons.jsx';
import { useAuth, isStaff } from '../auth.jsx';
import { useRoom, RoomSelector, ScopeNote } from '../room.jsx';
import ExportButton from '../ExportButton.jsx';
import InspectModal from '../components/InspectModal.jsx';
import Select from '../components/Select.jsx';

export default function Equipment() {
  const { user } = useAuth(), R = useRoom(), [f, set, clear] = useFilters();
  // Inspections start from the list, so "Awaiting inspection" can be worked through row by row without opening each unit first
  const [inspecting, setInspecting] = useState(null), staff = isStaff(user);
  const params = { ...f, ...R.params, limit: 10 };
  const { data, loading, error } = useApi('/equipment' + qs(params));
  const input = k => ({ value: f[k] || '', onChange: e => set({ [k]: e.target.value }) });
  // Everything the list is currently narrowed by, each removable without reopening the controls (sorting is not a filter)
  const chips = [
    f.search && { key: 'search', label: `Search: “${f.search}”`, onRemove: () => set({ search: '' }) },
    f.type && { key: 'type', label: chipLabel(f.type, 'Category: '), onRemove: () => set({ type: '' }) },
    f.status && { key: 'status', label: chipLabel(f.status, 'Status: '), onRemove: () => set({ status: '' }) },
    f.inspection && { key: 'inspection', label: chipLabel(f.inspection, 'Inspection: '), onRemove: () => set({ inspection: '' }) }
  ].filter(Boolean);
  return (
    <>
      <div className="page-head"><div><h1>Equipment</h1><ScopeNote what="Listing equipment in" /></div>{user?.role === 'admin' && <ExportButton type="equipment" params={params} label="Export equipment (CSV)" />}</div>
      <section className="card" aria-label="Room filter"><RoomSelector allowAll /></section>
      <section className="card filters" aria-label="Filters">
        <Field label="Search" className="wide"><span className="search-box"><Icon name="search" size={16} /><input type="search" placeholder="PC 1, asset tag (CCL102-PC01), name, brand…" aria-label="Search equipment" {...input('search')} /></span></Field>
        <Field label="Category"><Select {...input('type')}><option value="">All categories</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Status"><Select {...input('status')}><option value="">All statuses</option>{STATUSES.map(c => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Inspection"><Select {...input('inspection')}><option value="">Any</option><option value="awaiting">Awaiting inspection</option><option value="inspected">Recently inspected</option><option value="never">Never inspected</option></Select></Field>
        <Field label="Sort by"><Select {...input('sort')}><option value="">Asset tag</option><option value="room workstation">Room and workstation</option><option value="name">Name</option><option value="status">Status</option><option value="-dateAdded">Date registered (newest)</option><option value="-lastReported">Last reported</option></Select></Field>
        <div className="filters-foot">
          <FilterChips items={chips} />
          <button className="btn secondary" onClick={clear} disabled={!Object.keys(f).length}>Clear filters</button>
        </div>
      </section>
      <State loading={loading} error={error} empty={data && !data.data.length && 'No equipment matches the current room and filters.'}>
        {data && <>
          <div className="table-wrap"><table className="rtable"><thead><tr><th>Name</th><th>Asset tag</th><th>Category</th><th>Room</th><th>Status</th><th>Last inspection</th><th>Last reported</th><th><span className="sr">Actions</span></th></tr></thead><tbody>
            {data.data.map(e => <tr key={e._id}>
              <td data-label="Name"><b>{wsName(e)}</b>{e.workstation > 0 && e.type !== 'Desktop PC' && <small className="muted"> ({e.name})</small>}{e.archived && <small className="muted"> (retired)</small>}</td>
              <td data-label="Asset tag">{e.assetTag}</td><td data-label="Category">{e.type}</td><td data-label="Room">{e.room}</td>
              <td data-label="Status"><StatusBadge status={e.status} /></td><td data-label="Last inspection">{fmt(e.lastInspection)}</td><td data-label="Last reported">{fmt(e.lastReported)}</td>
              <td className="actions"><Link className="btn secondary sm" to={'/equipment/' + e._id}>View details<span className="sr"> for {e.assetTag}</span></Link>
                {staff && !e.archived && (inspectedRecently(e)
                  ? <span className="badge st-working" title={`Inspected ${fmt(e.lastInspection)}; the next routine check is due in 30 days`}><Icon name="check" size={12} />Inspected</span>
                  : <button className="btn secondary sm" onClick={() => setInspecting(e)}>Start inspection<span className="sr"> for {e.assetTag}</span></button>)}</td></tr>)}
          </tbody></table></div>
          <Pager {...data} onPage={p => set({ page: String(p) })} />
        </>}
      </State>
      {inspecting && <InspectModal equipment={inspecting} onClose={() => setInspecting(null)} />}
    </>
  );
}
