export const asset = (path) => import.meta.env.BASE_URL + path

const DAY = 86400000
const parse = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function tripStatus(trip, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const start = parse(trip.start)
  const end = parse(trip.end)
  const days = Math.round((start - today) / DAY)
  if (today > end) return { label: 'Done', tone: 'past' }
  if (today >= start) return { label: 'Happening now', tone: 'now' }
  if (days === 1) return { label: 'Tomorrow', tone: 'soon' }
  return { label: `In ${days} days`, tone: days <= 30 ? 'soon' : 'later' }
}

export const money = (n) => '$' + n.toLocaleString('en-US')


// Participants by id, in the order given.
export function peopleFor(trip, ids = []) {
  // guests: people joining for a day, not on the whole trip
  const all = [...(trip.participants || []), ...(trip.guests || [])]
  return ids.map((id) => all.find((p) => p.id === id)).filter(Boolean)
}

// 'Sun Dec 27 (TBD)' -> { dow: 'Sun', day: '27', note: '(TBD)' }
export function splitWhen(when = '') {
  const m = when.match(/^(\w{3})\s+\w{3}\s+(\d{1,2})\s*(.*)$/)
  return m ? { dow: m[1], day: m[2], note: m[3] } : { dow: '', day: when, note: '' }
}

export function isPast(trip, now = new Date()) {
  return tripStatus(trip, now).tone === 'past'
}
