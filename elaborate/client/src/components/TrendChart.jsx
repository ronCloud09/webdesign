// Grouped bar chart: reports raised vs. resolved per hour / day / month. Pure SVG, scales with its container.
const W = 720, H = 260, L = 40, R = 10, T = 14, B = 30;
const niceMax = m => (m <= 4 ? 4 : m <= 20 ? Math.ceil(m / 4) * 4 : Math.ceil(m / 20) * 20);   // always a multiple of 4 so the 4 gridlines are whole numbers

export default function TrendChart({ buckets, totals, unitLabel }) {
  const max = niceMax(Math.max(0, ...buckets.map(b => Math.max(b.reported, b.resolved)))), n = buckets.length, gw = (W - L - R) / n, bw = Math.max(3, Math.min(18, (gw - 6) / 2)), step = Math.ceil(n / 12);
  const y = v => T + (1 - v / max) * (H - T - B), ticks = Array.from({ length: 5 }, (_, i) => Math.round((max / 4) * i * 100) / 100);
  const peak = buckets.reduce((p, b) => (b.reported > (p?.reported || 0) ? b : p), null);
  return (
    <figure className="trend-fig">
      <div className="trend-legend"><span><i className="sw rep" />Reported <b>{totals.reported}</b></span><span><i className="sw res" />Resolved <b>{totals.resolved}</b></span>{peak && <span className="muted">Busiest {unitLabel}: <b>{peak.title}</b> ({peak.reported})</span>}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label={`Reports per ${unitLabel}. ${totals.reported} reported and ${totals.resolved} resolved in total.`}>
        {ticks.map(t => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid-line" /><text x={L - 6} y={y(t) + 4} textAnchor="end" className="axis">{t}</text></g>)}
        {buckets.map((b, i) => {
          const x = L + i * gw + (gw - (b.resolved || b.reported ? bw * 2 + 2 : 0)) / 2, cx = L + i * gw + gw / 2;
          return <g key={b.key}><title>{`${b.title}: ${b.reported} reported, ${b.resolved} resolved`}</title>
            <rect x={L + i * gw} y={T} width={gw} height={H - T - B} className="hit" />
            <rect x={x} y={y(b.reported)} width={bw} height={H - B - y(b.reported)} rx="2" className="bar-rep" />
            <rect x={x + bw + 2} y={y(b.resolved)} width={bw} height={H - B - y(b.resolved)} rx="2" className="bar-res" />
            {i % step === 0 && <text x={cx} y={H - 10} textAnchor="middle" className="axis">{b.label}</text>}</g>;
        })}
        {!totals.reported && !totals.resolved && <text x={W / 2} y={H / 2} textAnchor="middle" className="axis">No reports in this period</text>}
      </svg>
    </figure>
  );
}
