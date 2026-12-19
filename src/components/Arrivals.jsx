import { AvatarStack } from './Avatar.jsx'
import { peopleFor } from '../lib.js'

const ROW = 48

// Merged route ticket: every airport people fly in from, joined into one line per destination,
// with each person's circle beside their airport and whoever is already there beside the destination.
export default function Arrivals({ trip }) {
  return (
    <div className="arr">
      {trip.arrivals.map((leg, i) => (
        <Leg key={leg.to} leg={leg} trip={trip} minor={i > 0} />
      ))}
    </div>
  )
}

function Leg({ leg, trip, minor }) {
  const n = leg.from.length
  const h = n * ROW
  const yc = h / 2
  const merge = n > 1
  const paths = leg.from.map((_, i) => {
    const y = ROW / 2 + i * ROW
    return merge ? `M0 ${y} C 34 ${y} 40 ${yc} 64 ${yc} L 100 ${yc}` : `M0 ${y} L 100 ${y}`
  })
  const who = leg.from.map((f) => f.code).join(', ')
  return (
    <div className={`leg ${minor ? 'leg--minor' : ''} ${leg.label ? 'leg--label' : ''}`} style={{ height: h }}>
      <p className="sr-only">
        {who} to {leg.to}
        {leg.label ? `, ${leg.label}` : ''}
      </p>
      <div className="leg-from" aria-hidden="true">
        {leg.from.map((f) => (
          <div className="leg-row" key={f.code}>
            <span className="code">{f.code}</span>
            <AvatarStack people={peopleFor(trip, f.who)} size="sm" />
          </div>
        ))}
      </div>
      <div className="leg-line" aria-hidden="true">
        <svg className="leg-route" viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" width="100%" height={h}>
          {paths.map((d) => (
            <path key={d} d={d} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {merge && <span className="leg-dot" style={{ left: '64%', top: yc }} />}
        <span className="leg-plane" style={{ left: merge ? '83%' : '50%', top: yc }}>
          <Plane />
        </span>
        <span className="leg-dot" style={{ left: '100%', top: yc }} />
      </div>
      <div className="leg-to">
        <div className="leg-to-row">
          <span className="code code--to">{leg.to}</span>
          {leg.here && <AvatarStack people={peopleFor(trip, leg.here)} />}
        </div>
        {leg.label && <span className="leg-label">{leg.label}</span>}
      </div>
    </div>
  )
}

export function Plane() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18">
      <path
        transform="rotate(90 12 12)"
        fill="currentColor"
        d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z"
      />
    </svg>
  )
}
