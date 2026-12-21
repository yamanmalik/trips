// Saved flights (Supabase, own rows only) and the free flight-number route hint.
import { supabase } from '../expenses/api.js'

function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

const COLS = 'id, origin, dest, flight_no, flown_on, created_at'

export const listFlights = async () =>
  check(await supabase.from('flights').select(COLS).order('flown_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }))

export async function saveFlight({ id, origin, dest, flight_no, flown_on }) {
  const row = { origin, dest, flight_no: flight_no || null, flown_on: flown_on || null }
  if (id) return check(await supabase.from('flights').update(row).eq('id', id).select(COLS).single())
  return check(await supabase.from('flights').insert(row).select(COLS).single())
}

export const deleteFlight = async (id) => check(await supabase.from('flights').delete().eq('id', id))

export const FLIGHT_NO = /^([A-Z0-9]{2}|[A-Z]{3})[0-9]{1,4}[A-Z]?$/
export const cleanFlightNo = (s = '') => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)

// adsbdb.com: free, no key. It knows a flight number's usual route today, not on a past
// date, so this is only a suggestion the person confirms. Returns null when unknown.
export async function lookupRoute(flightNo) {
  if (!FLIGHT_NO.test(flightNo)) return null
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 6000)
  try {
    const res = await fetch(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(flightNo)}`, { signal: ctl.signal })
    if (!res.ok) return null
    const r = (await res.json())?.response?.flightroute
    const origin = r?.origin?.iata_code
    const dest = r?.destination?.iata_code
    if (!/^[A-Z]{3}$/.test(origin || '') || !/^[A-Z]{3}$/.test(dest || '')) return null
    return { origin, dest, airline: typeof r.airline?.name === 'string' ? r.airline.name.slice(0, 60) : '' }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
