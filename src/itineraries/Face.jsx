// Small shared pieces for made trips: a person's circle and the cover photo.
import { avatarColor } from '../components/Avatar.jsx'

const initials = (n = '') => n.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
export function Face({ p, size = 32 }) {
  return (
    <span className="it-face" style={{ width: size, height: size, background: avatarColor(p.username || p.display_name || '') }} title={p.display_name}>
      {initials(p.display_name)}
    </span>
  )
}

export function Cover({ trip, children, small }) {
  const c = trip.cover
  return (
    <section className={`it-cover${small ? ' it-cover--sm' : ''}`} style={{ background: c?.color || '#151922' }}>
      {c?.url && <img src={c.url} alt="" />}
      <div className="it-cover-shade" />
      {children}
    </section>
  )
}

