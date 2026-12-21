// Pure helpers for making a trip: dates, nights per city, day lists. No React, so they're tested.

const DAY = 86400000
export const toDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
export const toIso = (d) => d.toISOString().slice(0, 10)
export const addDays = (iso, n) => toIso(new Date(toDate(iso).getTime() + n * DAY))
export const nightsBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / DAY)
export const todayIso = (now = new Date()) => toIso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())))

// Every day of the trip, first to last (the last is travel day home).
export function tripDays(start, end) {
  const out = []
  for (let i = 0; i <= nightsBetween(start, end); i++) out.push(addDays(start, i))
  return out
}

// Which city each day is in: day i of the trip belongs to the stop whose nights cover it.
export function cityForDays(trip) {
  const days = tripDays(trip.start_date, trip.end_date)
  const out = {}
  let i = 0
  for (const s of trip.stops) {
    for (let n = 0; n < s.nights; n++) out[days[i++]] = s.city
  }
  out[days[days.length - 1]] = trip.stops.at(-1)?.city
  return out
}

// Spread a trip's nights over its cities: at least one each, extras to the first cities.
export function spreadNights(count, total) {
  if (count <= 0) return []
  const base = Math.max(1, Math.floor(total / count))
  const out = Array(count).fill(base)
  let left = total - base * count
  for (let i = 0; left > 0; i = (i + 1) % count, left--) out[i]++
  return out
}

// The rule the database checks too: every city at least 1 night, and they add up.
export function nightsProblem(stops, start, end) {
  if (!start || !end) return 'Pick your dates'
  const total = nightsBetween(start, end)
  if (total < 1) return 'The trip needs at least 1 night'
  if (total < stops.length) return `${stops.length} cities need at least ${stops.length} nights`
  if (stops.some((s) => !(s.nights >= 1))) return 'Every city needs at least 1 night'
  const sum = stops.reduce((a, s) => a + s.nights, 0)
  if (sum !== total) return sum < total ? `${total - sum} more night${total - sum === 1 ? '' : 's'} to place` : `${sum - total} night${sum - total === 1 ? '' : 's'} too many`
  return null
}

export const KINDS = [
  ['sunrise', 'Sunrise', '🌅'],
  ['breakfast', 'Breakfast', '🥐'],
  ['activity', 'Activity', '🎟️'],
  ['lunch', 'Lunch', '🍜'],
  ['photo', 'Photo spot', '📸'],
  ['sunset', 'Sunset', '🌇'],
  ['dinner', 'Dinner', '🍽️'],
  ['custom', 'Custom', '✨'],
]
export const KIND = Object.fromEntries(KINDS.map(([k, l, e]) => [k, { label: l, emoji: e }]))
// Entries without a time sit at the usual time for their kind.
const USUAL = { sunrise: 300, breakfast: 480, activity: 600, photo: 660, lunch: 750, custom: 900, sunset: 1110, dinner: 1170 }
const minutes = (e) => (e.at ? Number(e.at.slice(0, 2)) * 60 + Number(e.at.slice(3, 5)) : USUAL[e.kind] ?? 900)
export const sortEntries = (list) => [...list].sort((a, b) => minutes(a) - minutes(b) || a.id - b.id)

export const fmtDay = (iso, opts = { weekday: 'short', month: 'short', day: 'numeric' }) =>
  toDate(iso).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' })
export function rangeLabel(a, b) {
  const A = toDate(a)
  const B = toDate(b)
  const sameYear = A.getUTCFullYear() === B.getUTCFullYear()
  const left = fmtDay(a, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })
  const right = A.getUTCMonth() === B.getUTCMonth() && sameYear ? String(B.getUTCDate()) : fmtDay(b, { month: 'short', day: 'numeric' })
  return `${left}–${right}, ${B.getUTCFullYear()}`
}
export const isPastTrip = (t, now = new Date()) => t.end_date < todayIso(now)
