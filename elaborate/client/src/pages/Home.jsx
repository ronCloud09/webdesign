import { useState } from 'react';
import { Link } from 'react-router-dom';
import { slug } from '../api';
import { useApi, State } from '../ui.jsx';
import TrendChart from '../components/TrendChart.jsx';

const RANGES = [['today', 'Today', 'hour'], ['week', 'Week', 'day'], ['month', 'Month', 'day'], ['year', 'Year', 'month']];

// Admin dashboard: equipment summary, status distribution, reports and maintenance / inspections only.
// It is always system-wide; room and floor filtering lives on the Lab Map, Equipment and Reports pages.
export default function Home() {
  const sum = useApi('/dashboard/summary'), d = sum.data, [range, setRange] = useState('week'), trend = useApi('/dashboard/trend?range=' + range);
  const cards = d && [
    ['Total equipment', d.total, '/equipment', ''], ...Object.entries(d.statuses).map(([s, n]) => [s, n, '/equipment?status=' + encodeURIComponent(s), 'st-' + slug(s)]),
    ['Open reports', d.openReports, '/reports?active=1', ''], ['High-urgency reports', d.highUrgency, '/reports?active=1&urgency=High', 'st-broken'], ['Awaiting inspection', d.awaitingInspection, '/equipment?inspection=awaiting', '']
  ];
  return (
    <>
      <div className="page-head"><div><h1>Dashboard</h1><p className="muted crumbs">Overview of all laboratories</p></div></div>
      <State loading={sum.loading} error={sum.error}>{d && <>
        <div className="stats">{cards.map(([label, n, to, cls]) => <Link key={label} to={to} className={'stat ' + cls}><strong>{n}</strong><span>{label}</span></Link>)}</div>
        <div className="grid2">
          <section className="card"><h2>Status distribution</h2>
            {d.total === 0 ? <p className="muted">No equipment registered yet.</p> : Object.entries(d.statuses).map(([s, n]) => (
              <div className="bar" key={s}><span>{s}</span><div><i className={'st-' + slug(s)} style={{ width: `${(n / d.total) * 100}%` }} /></div><b>{n}</b></div>))}
          </section>
          <section className="card"><h2>Maintenance and inspections</h2>
            <dl className="kv">{Object.entries(d.maintenance.byStatus).map(([s, n]) => <div key={s}><dt>{s} reports</dt><dd>{n}</dd></div>)}
              <div><dt>Maintenance updates (30 days)</dt><dd>{d.maintenance.updatesLast30Days}</dd></div>
              <div><dt>Inspections passed (30 days)</dt><dd>{d.inspections.pass}</dd></div>
              <div><dt>Inspections failed (30 days)</dt><dd>{d.inspections.fail}</dd></div>
              <div><dt>Awaiting inspection</dt><dd>{d.awaitingInspection}</dd></div></dl>
          </section>
        </div>
        <section className="card"><div className="row between wrap"><h2>Reports over time</h2>
          <div className="seg" role="group" aria-label="Period">{RANGES.map(([k, l]) => <button key={k} className="seg-btn" aria-pressed={range === k} onClick={() => setRange(k)}>{l}</button>)}</div></div>
          <State loading={trend.loading} error={trend.error}>{trend.data && <TrendChart buckets={trend.data.buckets} totals={trend.data.totals} unitLabel={RANGES.find(r => r[0] === range)[2]} />}</State>
        </section>
      </>}</State>
    </>
  );
}
