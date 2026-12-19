// Projected cost per person: one big number, a smooth cumulative trend line over
// the trip's days, and a breakdown by category. All figures are estimates.
import { money } from '../lib.js'

const COLORS = { hotels: '#5856d6', transport: '#007aff', food: '#ff9500', activities: '#ff2d55' }

const DAY = 86400000
const parse = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const short = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// Smooth path through points (Catmull-Rom converted to cubic Béziers).
function smooth(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] || p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  return d
}

export default function CostProjection({ trip }) {
  const pr = trip.projection
  if (!pr) return null
  const items = pr.items.filter((i) => i.amount > 0)
  const total = items.reduce((a, i) => a + i.amount, 0)
  const rounded = Math.round(total / 50) * 50

  // Cumulative spend per day, scaled so the line ends at the total.
  const w = pr.curve
  const wsum = w.reduce((a, b) => a + b, 0)
  let run = 0
  const cum = [0, ...w.map((x) => (run += x) / wsum)]
  const W = 600
  const H = 180
  const top = 16
  const pts = cum.map((c, i) => [(i / (cum.length - 1)) * W, top + (1 - c) * (H - top)])
  const line = smooth(pts)
  const area = `${line} L${W},${H} L0,${H} Z`
  const start = parse(trip.start)
  const end = parse(trip.end)
  const mid = new Date(start.getTime() + Math.round((end - start) / DAY / 2) * DAY)
  const gid = `cp-${trip.id}`
  const accent = trip.accent || '#d9482f'

  return (
    <section className="cp">
      <h2 className="section-title">Projected cost</h2>
      <div className="cp-card">
        <div className="cp-head">
          <div>
            <p className="mono-label">Per person · estimate</p>
            <p className="cp-total">~{money(rounded)}</p>
            <p className="cp-sub">
              {trip.length} · about {money(Math.round(total / w.length))} a day
            </p>
          </div>
        </div>

        <figure className="cp-chart" aria-label={`Spending builds to about ${money(rounded)} over the trip`}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
                <stop offset="100%" stopColor={accent} stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((g) => (
              <line key={g} x1="0" x2={W} y1={top + g * (H - top)} y2={top + g * (H - top)} className="cp-grid" />
            ))}
            <g className="cp-reveal">
              <path d={area} fill={`url(#${gid})`} />
              <path d={line} fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </g>
          </svg>
          <span className="cp-end" style={{ background: accent }} />
          <figcaption className="cp-x">
            <span>{short(start)}</span>
            <span>{short(mid)}</span>
            <span>{short(end)}</span>
          </figcaption>
        </figure>

        <div className="cp-bar" aria-hidden="true">
          {items.map((i) => (
            <span key={i.key} style={{ flexGrow: i.amount, background: COLORS[i.key] || '#8e8e93' }} />
          ))}
        </div>

        <ul className="cp-list">
          {pr.items.map((i) => (
            <li key={i.key}>
              <span className="cp-dot" style={{ background: COLORS[i.key] || '#8e8e93' }} />
              <span className="cp-label">
                <strong>{i.label}</strong>
                {i.note && <span>{i.note}</span>}
              </span>
              <span className="cp-amt">
                {i.amount ? money(i.amount) : '$0'}
                <small>{Math.round((i.amount / total) * 100)}%</small>
              </span>
            </li>
          ))}
        </ul>
        <p className="cp-note">{pr.note}</p>
        <a className="cp-link" href={`#/${trip.id}/expenses`}>
          Track what you actually spend →
        </a>
      </div>
    </section>
  )
}
