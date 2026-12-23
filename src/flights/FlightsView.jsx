import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { airports } from '../data/airports.js'
import { Sheet } from '../expenses/ui.jsx'
import { arcPath, distanceMi, EARTH_AROUND_MI, hoursFor, project } from './geo.js'
import { FLIGHT_NO, cleanFlightNo, deleteFlight, listFlights, lookupRoute, saveFlight } from './api.js'

const BY_CODE = new Map(airports.map((a) => [a[0], a]))
const pt = (code) => {
  const a = BY_CODE.get(code)
  return a && [a[5], a[4]]
}
const fold = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const SEARCH = airports.map((a) => [a, fold(`${a[1]} ${a[2]}`)])
const nf = new Intl.NumberFormat('en-US')
const city = (code) => (BY_CODE.get(code)?.[2] || BY_CODE.get(code)?.[1] || code).split(',')[0]

function fmtDate(d) {
  if (!d) return ''
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function searchAirports(q, limit = 6) {
  const s = fold(q.trim())
  if (!s) return []
  const exact = BY_CODE.get(s.toUpperCase())
  // Best matches first: the code, then names or cities that start with the text,
  // then a word that starts with it, then anywhere (4+ letters). Big airports lead each group.
  const groups = [exact ? [exact] : [], [], [], []]
  for (const [a, text] of SEARCH) {
    if (a === exact) continue
    if (text.startsWith(s)) groups[1].push(a)
    else if (text.includes(` ${s}`)) groups[2].push(a)
    else if (s.length >= 4 && text.includes(s)) groups[3].push(a)
  }
  return groups.flat().slice(0, limit)
}

export function flightStats(flights) {
  const legs = flights.map((f) => ({ ...f, mi: distanceMi(pt(f.origin), pt(f.dest)) })).filter((f) => Number.isFinite(f.mi))
  const miles = legs.reduce((s, f) => s + f.mi, 0)
  const hours = legs.reduce((s, f) => s + hoursFor(f.mi), 0)
  const airportsSeen = new Set(legs.flatMap((f) => [f.origin, f.dest]))
  const longest = legs.reduce((b, f) => (!b || f.mi > b.mi ? f : b), null)
  const routes = {}
  for (const f of legs) {
    const k = [f.origin, f.dest].sort().join('-')
    routes[k] = (routes[k] || 0) + 1
  }
  const [topRoute, topCount] = Object.entries(routes).sort((a, b) => b[1] - a[1])[0] || []
  return { legs, miles, hours, airports: airportsSeen, longest, topRoute: topCount >= 2 ? topRoute.split('-') : null, topCount }
}

// `theirs` ([{ id, origin, dest }]) shows someone else's flights: the map and totals only.
export default function FlightsView({ map, theirs, first }) {
  const [own, setFlights] = useState(null)
  const flights = theirs || own
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const close = useCallback(() => setEditing(null), [])
  useEffect(() => {
    if (theirs) return
    listFlights()
      .then(setFlights)
      .catch((e) => setError(e.message))
  }, [theirs])

  const st = useMemo(() => flightStats(flights || []), [flights])
  const laps = st.miles / EARTH_AROUND_MI
  const list = showAll ? st.legs : st.legs.slice(0, 5)

  const onSaved = (row) => {
    setFlights((fs) => {
      const rest = (fs || []).filter((f) => f.id !== row.id)
      return [row, ...rest].sort((a, b) => (b.flown_on || '').localeCompare(a.flown_on || '') || b.created_at.localeCompare(a.created_at))
    })
    setEditing(null)
  }
  const onDeleted = (id) => {
    setFlights((fs) => fs.filter((f) => f.id !== id))
    setEditing(null)
  }

  return (
    <>
      <div className="wmap">
        <div className="wmap-map">
          {map ? (
            <svg viewBox={`0 30 ${map.W} ${map.H - 60}`} role="img" aria-label={`World map with ${st.legs.length} flights drawn`}>
              {map.shapes.map(([c, d], i) => (
                <path key={i} d={d} fill="#232836" stroke="#323848" strokeWidth="0.7" />
              ))}
              {st.legs.map((f) => (
                <path key={f.id} className="fmap-arc" d={arcPath(pt(f.origin), pt(f.dest))} fill="none" stroke="#e9b44c" strokeWidth="1.6" strokeOpacity="0.85" strokeLinecap="round" />
              ))}
              {[...st.airports].map((c) => {
                const [x, y] = project(...pt(c))
                return (
                  <g key={c}>
                    <circle cx={x} cy={y} r="5" fill="#f4d38a" fillOpacity="0.18" />
                    <circle cx={x} cy={y} r="2.4" fill="#f4d38a" />
                  </g>
                )
              })}
            </svg>
          ) : null}
        </div>
        <div className="wmap-legend">
          <span>
            <i style={{ background: '#e9b44c' }} />
            {theirs ? 'Flights' : 'Your flights'}
          </span>
          <span>
            <i style={{ background: '#f4d38a', borderRadius: '50%' }} />
            Airports
          </span>
        </div>
      </div>

      {error ? <p className="notice">Couldn’t load your flights: {error}</p> : null}

      {theirs && st.legs.length === 0 ? <p className="prof-empty">{first} hasn’t logged any flights yet.</p> : null}
      {!theirs && flights && st.legs.length === 0 ? (
        <button type="button" className="wmap-top fl-start" onClick={() => setEditing({})}>
          <span>
            Start your flight log
            <b>Add the flights you’ve taken</b>
          </span>
          <span className="wmap-top-n">›</span>
        </button>
      ) : null}

      {st.legs.length > 0 ? (
        <div className="wmap-stats">
          <p className="wmap-big">
            <b>{nf.format(st.miles)}</b> miles flown
          </p>
          <div className="fl-earth">
            <span>{laps >= 1 ? `${laps.toFixed(1)}× around the Earth` : `${Math.round(laps * 100)}% of the way around the Earth`}</span>
            <div className="wmap-bar">
              <i style={{ width: `${Math.max(2, (laps % 1) * 100)}%` }} />
            </div>
          </div>
          <div className="fl-tiles">
            <div>
              <b>{st.legs.length}</b>
              <span>{st.legs.length === 1 ? 'Flight' : 'Flights'}</span>
            </div>
            <div>
              <b>{st.airports.size}</b>
              <span>Airports</span>
            </div>
            <div>
              <b>~{Math.round(st.hours)}h</b>
              <span>In the air</span>
            </div>
          </div>
          {st.longest ? (
            <div className="wmap-top">
              <span>
                Longest flight
                <b>
                  {st.longest.origin} → {st.longest.dest}
                </b>
              </span>
              <span className="wmap-top-n">
                {nf.format(st.longest.mi)} mi<small>~{Math.round(hoursFor(st.longest.mi))}h</small>
              </span>
            </div>
          ) : null}
          {st.topRoute ? (
            <div className="wmap-top">
              <span>
                Most-flown route
                <b>
                  {st.topRoute[0]} ⇄ {st.topRoute[1]}
                </b>
              </span>
              <span className="wmap-top-n">{st.topCount} times</span>
            </div>
          ) : null}

          {theirs ? null : (
          <div className="fl-list">
            <div className="fl-list-h">
              Your flights
              {st.legs.length > 5 ? (
                <button type="button" className="xs-link" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? 'Show less' : `See all ${st.legs.length}`}
                </button>
              ) : null}
            </div>
            {list.map((f) => (
              <button key={f.id} type="button" className="fl-row" onClick={() => setEditing(f)}>
                <span className={f.flight_no ? 'fl-code' : 'fl-code fl-code--none'}>{f.flight_no || '—'}</span>
                <span className="fl-rt">
                  {f.origin} → {f.dest}
                  <small>{[fmtDate(f.flown_on), `${city(f.origin)} to ${city(f.dest)}`].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="fl-mi">{nf.format(f.mi)} mi</span>
              </button>
            ))}
          </div>
          )}
        </div>
      ) : null}

      {!theirs && flights ? (
        <button type="button" className="fl-add" onClick={() => setEditing({})}>
          ✈︎ Add a flight
        </button>
      ) : null}

      {editing ? <FlightSheet flight={editing} onClose={close} onSaved={onSaved} onDeleted={onDeleted} /> : null}
    </>
  )
}

function AirportField({ label, value, onChange, autoFocus }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const picked = value ? BY_CODE.get(value) : null
  const results = useMemo(() => searchAirports(q), [q])
  const input = useRef(null)
  return (
    <div className="fl-ap">
      <span className="fl-ap-label">{label}</span>
      {picked && !open ? (
        <button
          type="button"
          className="fl-ap-picked"
          onClick={() => {
            setOpen(true)
            setQ('')
            setTimeout(() => input.current?.focus(), 0)
          }}
        >
          <b>{picked[0]}</b>
          <span>
            {picked[1]}
            {picked[2] ? ` · ${picked[2]}` : ''}
          </span>
        </button>
      ) : (
        <>
          <input
            ref={input}
            data-autofocus={autoFocus ? '' : undefined}
            className="fl-ap-input"
            value={q}
            placeholder="City, airport or code"
            autoComplete="off"
            onChange={(e) => {
              setQ(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            aria-label={label}
          />
          {open && results.length ? (
            <div className="fl-sug" role="listbox">
              {results.map((a) => (
                <button
                  key={a[0]}
                  type="button"
                  role="option"
                  aria-selected="false"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(a[0])
                    setQ('')
                    setOpen(false)
                  }}
                >
                  <b>{a[0]}</b>
                  <span>
                    {a[1]}
                    {a[2] ? ` · ${a[2]}` : ''}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}

function FlightSheet({ flight, onClose, onSaved, onDeleted }) {
  const [no, setNo] = useState(flight.flight_no || '')
  const [date, setDate] = useState(flight.flown_on || '')
  const [origin, setOrigin] = useState(flight.origin || '')
  const [dest, setDest] = useState(flight.dest || '')
  const [hint, setHint] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setHint(null)
    if (!FLIGHT_NO.test(no) || no === flight.flight_no) return
    let live = true
    const t = setTimeout(() => {
      lookupRoute(no).then((r) => live && r && BY_CODE.has(r.origin) && BY_CODE.has(r.dest) && setHint(r))
    }, 500)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [no, flight.flight_no])

  const noOk = !no || FLIGHT_NO.test(no)
  const canSave = origin && dest && origin !== dest && noOk
  const mi = origin && dest && origin !== dest ? distanceMi(pt(origin), pt(dest)) : null

  async function save() {
    setBusy(true)
    setError('')
    try {
      onSaved(await saveFlight({ id: flight.id, origin, dest, flight_no: no, flown_on: date }))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  async function remove() {
    setBusy(true)
    try {
      await deleteFlight(flight.id)
      onDeleted(flight.id)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <Sheet title={flight.id ? 'Edit flight' : 'Add a flight'} onClose={onClose} onSubmit={save} submitting={busy} canSubmit={!!canSave}>
      <p className="fl-help">The flight number and date are optional. The airports are what count.</p>
      <div className="fl-two">
        <label className="fl-field">
          <span>Flight number</span>
          <input value={no} placeholder="VS4" maxLength={8} autoCapitalize="characters" autoComplete="off" onChange={(e) => setNo(cleanFlightNo(e.target.value))} />
        </label>
        <label className="fl-field">
          <span>Date</span>
          <input type="date" value={date} min="1950-01-01" max="2100-01-01" onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {!noOk ? <p className="fl-warn">Flight numbers look like VS4 or BA342.</p> : null}
      {hint && (hint.origin !== origin || hint.dest !== dest) ? (
        <div className="fl-found">
          <span>
            <b>Usual route for {no}</b>
            {hint.airline ? `${hint.airline} · ` : ''}
            {city(hint.origin)} {hint.origin} → {city(hint.dest)} {hint.dest}. Check it matches your flight.
          </span>
          <button
            type="button"
            className="xp-btn"
            onClick={() => {
              setOrigin(hint.origin)
              setDest(hint.dest)
            }}
          >
            Use
          </button>
        </div>
      ) : null}
      <AirportField label="From" value={origin} onChange={setOrigin} autoFocus={!flight.id} />
      <AirportField label="To" value={dest} onChange={setDest} />
      {origin && dest && origin === dest ? <p className="fl-warn">From and To need to be different airports.</p> : null}
      {mi ? (
        <div className="fl-route">
          <b>{origin}</b>
          <span>
            {nf.format(mi)} mi · ~{Math.round(hoursFor(mi))}h
          </span>
          <b>{dest}</b>
        </div>
      ) : null}
      {error ? <p className="fl-warn">{error}</p> : null}
      {flight.id ? (
        <button type="button" className="fl-delete" onClick={remove} disabled={busy}>
          Delete flight
        </button>
      ) : null}
    </Sheet>
  )
}
