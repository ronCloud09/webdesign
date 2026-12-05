import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { slug, wsName } from '../api';
import { useApi, State, UrgencyBadge, ReportBadge } from '../ui.jsx';
import { Icon } from '../icons.jsx';
import Select from '../components/Select.jsx';
import { useRoom } from '../room.jsx';
import { useAuth, isStaff } from '../auth.jsx';
import TrendChart from '../components/TrendChart.jsx';
import './Dashboard.css';

const RANGES = [['today', 'Today', 'hour'], ['week', 'Week', 'day'], ['month', 'Month', 'day'], ['year', 'Year', 'month']];

// Admin dashboard: equipment summary, status distribution, reports and maintenance / inspections only.
// It is always system-wide; room and floor filtering lives on the Lab Map, Equipment and Reports pages.
const URGENCY_RANK = { High: 3, Medium: 2, Low: 1 };

export default function Home() {
  const sum = useApi('/dashboard/summary'), d = sum.data, [range, setRange] = useState('week'), trend = useApi('/dashboard/trend?range=' + range);
  const R = useRoom(), { user } = useAuth(), staff = isStaff(user);
  // The work queue is for staff; students never request it
  const unresolved = useApi(staff ? '/reports?active=1&limit=20' : null);
  // The most urgent of the latest unresolved reports, newest first within an urgency level
  const attention = useMemo(() => [...(unresolved.data?.data || [])]
    .sort((a, b) => URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency] || new Date(b.reportDate) - new Date(a.reportDate))
    .slice(0, 5), [unresolved.data]);
  // Rooms with the most items needing attention, so a whole floor can be checked in one visit
  const busyRooms = useMemo(() => R.rooms.filter(r => r.attention > 0).sort((a, b) => b.attention - a.attention).slice(0, 6), [R.rooms]);
  // One row of four: what the fleet is, then the work it needs. Status counts live in the distribution panel below,
  // so the same five figures are not printed twice on one screen.
  const cards = d && [
    ['Total equipment', d.total, '/equipment', ''],
    ['Open reports', d.openReports, '/reports?active=1', 'tone-accent'],
    ['High-urgency reports', d.highUrgency, '/reports?active=1&urgency=High', 'tone-bad'],
    ['Awaiting inspection', d.awaitingInspection, '/equipment?inspection=awaiting', 'tone-warn']
  ];
  const tile = ([label, n, to, cls]) => <Link key={label} to={to} className={'stat ' + cls}><strong>{n}</strong><span>{label}</span></Link>;
  return (
    <div className="home">
      <div className="page-head"><div><h1>Dashboard</h1><p className="muted crumbs">Overview of all laboratories</p></div></div>
      <State loading={sum.loading} error={sum.error}>{d && <>
        <div className="stats">{cards.map(tile)}</div>
        <div className="dash">
          <section className="card dash-main">
            <div className="row between wrap"><h2>Reports over time</h2>
              <label className="range-pick"><span className="sr">Period</span><Select value={range} onChange={e => setRange(e.target.value)}>{RANGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></label>
            </div>
            <State loading={trend.loading} error={trend.error}>{trend.data && <TrendChart buckets={trend.data.buckets} totals={trend.data.totals} unitLabel={RANGES.find(r => r[0] === range)[2]} />}</State>
          </section>
          <div className="dash-side">
            <section className="card"><h2>Equipment status</h2>
              {d.total === 0 ? <p className="muted">No equipment registered yet.</p> : Object.entries(d.statuses).map(([s, n]) => (
                <Link className="bar" key={s} to={'/equipment?status=' + encodeURIComponent(s)} title={`Show ${s.toLowerCase()} equipment`}>
                  <span>{s}</span><div><i className={'st-' + slug(s)} style={{ width: `${(n / d.total) * 100}%` }} /></div><b>{n}</b></Link>))}
            </section>
            <section className="card"><h2>Inspections and maintenance</h2>
              <dl className="kv lines one">
                <div><dt>Maintenance updates (30 days)</dt><dd>{d.maintenance.updatesLast30Days}</dd></div>
                <div><dt>Inspections passed (30 days)</dt><dd>{d.inspections.pass}</dd></div>
                <div><dt>Inspections failed (30 days)</dt><dd>{d.inspections.fail}</dd></div>
              </dl>
            </section>
          </div>
        </div>
        {/* What to act on, and where: the reports themselves and the rooms carrying the most problems. Staff only. */}
        {staff && <div className="dash-lists">
          <section className="card">
            <div className="row between wrap"><h2>Unresolved reports</h2><Link className="card-action" to="/reports?active=1"><Icon name="clipboard" size={15} />All reports</Link></div>
            <State loading={unresolved.loading} error={unresolved.error} empty={!attention.length && 'No unresolved reports.'}>
              <ul className="rows">{attention.map(r => {
                const eq = r.equipmentId;
                return <li key={r._id}>
                  <div className="row-main"><span><Link to={'/reports?q=' + r.refNo}><b>{r.refNo}</b></Link> <span className="muted small">{eq ? `${wsName(eq)} · ${eq.room}` : 'Removed equipment'}</span></span>
                    <span className="muted small">{r.issueCategory}: {r.issueType}</span></div>
                  <div className="row"><UrgencyBadge urgency={r.urgency} /><ReportBadge status={r.status} /></div>
                </li>;
              })}</ul>
            </State>
          </section>
          <section className="card">
            <div className="row between wrap"><h2>Rooms needing attention</h2><Link className="card-action" to="/map"><Icon name="map" size={15} />Lab Map</Link></div>
            {R.loading ? <p className="state">Loading…</p> : R.error ? <p className="state error">{R.error}</p> : !busyRooms.length ? <p className="muted">Every laboratory is in good shape.</p> : <>
              <p className="muted small">Share of each room's equipment that needs attention</p>
              {busyRooms.map(r => <Link className="bar" key={r.room} to="/map" onClick={() => R.setRoom(r.room)} title={`${r.attention} of ${r.total} items in ${r.room} need attention`}>
                <span>{r.room}</span><div><i className="st-needs-attention" style={{ width: `${r.total ? (r.attention / r.total) * 100 : 0}%` }} /></div><b>{r.attention}</b>
              </Link>)}
              {R.rooms.length > busyRooms.length && <p className="muted small mt">{R.rooms.length - busyRooms.length} other {R.rooms.length - busyRooms.length === 1 ? 'laboratory is' : 'laboratories are'} in good shape.</p>}
            </>}
          </section>
        </div>}
      </>}</State>
    </div>
  );
}
