// City and airport suggestions from the bundled airport list (big file: load only when making or viewing a trip).
import { airports } from '../data/airports.js'

// Cities to suggest for a country: places with an airport, big ones first.
const fold = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
// 'Shanghai (Pudong)' -> 'Shanghai'
const cityOf = (a) => (a[2] || '').split(',')[0].replace(/\s*\(.*\)\s*$/, '').trim()
export function citiesIn(country) {
  const seen = new Map()
  for (const a of airports) {
    if (a[3] !== country || !a[2]) continue
    const name = cityOf(a)
    const k = fold(name)
    if (!seen.has(k) || a[6]) seen.set(k, { name, big: !!a[6] || !!seen.get(k)?.big })
  }
  return [...seen.values()].sort((x, y) => (y.big - x.big) || x.name.localeCompare(y.name)).map((c) => c.name)
}
export function searchCities(country, q, limit = 8) {
  const s = fold(q.trim())
  const all = citiesIn(country)
  if (!s) return all.slice(0, limit)
  return all.filter((c) => fold(c).startsWith(s)).concat(all.filter((c) => !fold(c).startsWith(s) && fold(c).includes(` ${s}`))).slice(0, limit)
}
export const CITY = /^\p{L}[\p{L}\s.,'’()-]*$/u

// Airports in or near a city (same country, same city name), big first.
export function airportsFor(country, city) {
  const c = fold(city)
  return airports
    .filter((a) => a[3] === country && (fold(cityOf(a)) === c || fold(a[1]).includes(c)))
    .sort((x, y) => y[6] - x[6])
}

