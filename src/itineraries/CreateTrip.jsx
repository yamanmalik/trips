// Make a trip in five steps: country, cities in order, dates (1 night minimum per city),
// airports in and out, then whether to track expenses. The cover photo comes from Pexels for the first city.
import { useEffect, useMemo, useState } from 'react'
import { countryName, flag, searchCountries } from '../data/countries.js'
import { searchAirports } from '../flights/FlightsView.jsx'
import { airports } from '../data/airports.js'
import { createItinerary, coverPhotos } from './api.js'
import { nightsBetween, nightsProblem, spreadNights, todayIso, addDays, rangeLabel } from './plan.js'
import { CITY, airportsFor, searchCities } from './places.js'

const BY_CODE = new Map(airports.map((a) => [a[0], a]))
const POPULAR = ['JP', 'IT', 'FR', 'ES', 'TR', 'GB', 'CN', 'MA', 'AE', 'PT', 'GR', 'MX']
const STEPS = ['Country', 'Cities', 'Dates', 'Airports', 'Expenses']

export default function CreateTrip({ draft = {} }) {
  const [step, setStep] = useState(draft.step || 0)
  const [country, setCountry] = useState(draft.country || '')
  const [cities, setCities] = useState(draft.cities || []) // [{ city, nights }]
  const [past, setPast] = useState(!!draft.past)
  const [start, setStart] = useState(draft.start || '')
  const [end, setEnd] = useState(draft.end || '')
  const [title, setTitle] = useState(draft.title || '')
  const [notFlying, setNotFlying] = useState(false)
  const [flyIn, setFlyIn] = useState('')
  const [flyOut, setFlyOut] = useState('')
  const [home, setHome] = useState(draft.home || '')
  const [expenses, setExpenses] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const total = start && end ? nightsBetween(start, end) : 0
  // Keep nights in step with the dates: spread them again when the dates or cities change.
  useEffect(() => {
    if (total >= 1 && cities.length) {
      const sum = cities.reduce((a, c) => a + c.nights, 0)
      if (sum !== total) {
        const n = spreadNights(cities.length, total)
        setCities((cs) => cs.map((c, i) => ({ ...c, nights: n[i] })))
      }
    }
  }, [total, cities.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayIso()
  const dateProblem = !start || !end
    ? 'Pick your dates'
    : past && end >= today
      ? 'A past trip has to end before today'
      : !past && start < today
        ? 'An upcoming trip starts today or later'
        : total > 120
          ? 'Trips can be up to 120 nights'
          : nightsProblem(cities, start, end)

  const canNext = [!!country, cities.length > 0, !dateProblem && title.trim().length > 0, notFlying || (!!flyIn && !!flyOut), true][step]

  function back() {
    if (step === 0) window.location.hash = '#/'
    else setStep(step - 1)
  }

  async function create() {
    setBusy(true)
    setError('')
    try {
      const photos = await coverPhotos(cities[0].city).catch(() => [])
      const p = photos[0]
      const id = await createItinerary({
        title: title.trim(),
        country,
        start_date: start,
        end_date: end,
        stops: cities,
        not_flying: notFlying,
        fly_in: notFlying ? null : flyIn,
        fly_out: notFlying ? null : flyOut,
        home_airport: home || null,
        expenses,
        cover: p ? { url: p.url, thumb: p.thumb, color: p.color, photographer: p.photographer, photographer_url: p.photographer_url, pexels_url: p.pexels_url } : null,
      })
      window.location.hash = `#/t/${id}`
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <main className="mk">
      <header className="mk-top">
        <button type="button" className="mk-back" onClick={back} aria-label={step ? 'Back' : 'Close'}>
          {step ? '‹' : '✕'}
        </button>
        <div className="mk-dots" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span key={s} className={i <= step ? 'on' : ''} />
          ))}
        </div>
        <span className="mk-step">{step + 1}/{STEPS.length}</span>
      </header>

      {step === 0 && <CountryStep value={country} onPick={(c) => { if (c !== country) { setCities([]); setFlyIn(''); setFlyOut('') } setCountry(c); setStep(1) }} />}
      {step === 1 && <CitiesStep country={country} cities={cities} setCities={setCities} />}
      {step === 2 && (
        <DatesStep
          {...{ cities, setCities, past, setPast, start, setStart, end, setEnd, total, today, title, setTitle }}
          country={country}
          problem={dateProblem}
        />
      )}
      {step === 3 && <AirportsStep {...{ country, cities, notFlying, setNotFlying, flyIn, setFlyIn, flyOut, setFlyOut, home, setHome, past }} />}
      {step === 4 && <ExpensesStep on={expenses} setOn={setExpenses} />}

      <footer className="mk-foot">
        {error && <p className="mk-err" role="alert">{error}</p>}
        {step < STEPS.length - 1 ? (
          <button type="button" className="mk-go" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {step === 2 && dateProblem && start && end ? dateProblem : 'Continue'}
          </button>
        ) : (
          <button type="button" className="mk-go" disabled={!canNext || busy} onClick={create}>
            {busy ? 'Creating your trip…' : past ? 'Save past trip' : 'Create trip'}
          </button>
        )}
      </footer>
    </main>
  )
}

function CountryStep({ value, onPick }) {
  const [q, setQ] = useState('')
  const hits = q ? searchCountries(q).slice(0, 8).map((r) => r[0]) : POPULAR
  return (
    <section className="mk-body">
      <p className="kicker">New trip</p>
      <h1 className="mk-h">Where are you going?</h1>
      <input className="mk-search" placeholder="Search a country" value={q} onChange={(e) => setQ(e.target.value)} autoFocus aria-label="Search a country" />
      {!q && <p className="kicker kicker--muted">Popular</p>}
      <div className="mk-grid">
        {hits.map((c) => (
          <button type="button" key={c} className={`mk-country${c === value ? ' on' : ''}`} onClick={() => onPick(c)}>
            <span className="mk-flag">{flag(c)}</span>
            <span>{countryName[c]}</span>
          </button>
        ))}
        {q && !hits.length && <p className="mk-hint">No country matches “{q}”.</p>}
      </div>
    </section>
  )
}

function CitiesStep({ country, cities, setCities }) {
  const [q, setQ] = useState('')
  const chosen = new Set(cities.map((c) => c.city.toLowerCase()))
  const hits = searchCities(country, q, 10).filter((c) => !chosen.has(c.toLowerCase()))
  const typed = q.trim().replace(/\s+/g, ' ')
  const canAddTyped = typed.length >= 2 && typed.length <= 60 && CITY.test(typed) && !chosen.has(typed.toLowerCase()) && !hits.some((h) => h.toLowerCase() === typed.toLowerCase())
  const add = (city) => {
    if (cities.length >= 20) return
    setCities([...cities, { city, nights: 1 }])
    setQ('')
  }
  const move = (i, d) => {
    const next = [...cities]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setCities(next)
  }
  return (
    <section className="mk-body">
      <p className="kicker">{flag(country)} {countryName[country]}</p>
      <h1 className="mk-h">Which cities?</h1>
      <p className="mk-sub">Add them in the order you’ll visit.</p>
      {cities.length > 0 && (
        <ol className="mk-route">
          {cities.map((c, i) => (
            <li key={c.city}>
              <span className="mk-num">{i + 1}</span>
              <b>{c.city}</b>
              <span className="mk-route-act">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${c.city} earlier`}>↑</button>
                <button type="button" disabled={i === cities.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${c.city} later`}>↓</button>
                <button type="button" onClick={() => setCities(cities.filter((_, j) => j !== i))} aria-label={`Remove ${c.city}`}>✕</button>
              </span>
            </li>
          ))}
        </ol>
      )}
      <input className="mk-search" placeholder={cities.length ? 'Add another city' : 'Search a city'} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search a city" />
      <div className="mk-chips">
        {canAddTyped && (
          <button type="button" className="mk-chip mk-chip--add" onClick={() => add(typed)}>
            + Add “{typed}”
          </button>
        )}
        {hits.map((c) => (
          <button type="button" key={c} className="mk-chip" onClick={() => add(c)}>
            + {c}
          </button>
        ))}
      </div>
    </section>
  )
}

function DatesStep({ country, cities, setCities, past, setPast, start, setStart, end, setEnd, total, today, title, setTitle, problem }) {
  const [touched, setTouched] = useState(false)
  useEffect(() => {
    if (!touched && !title) setTitle(cities.length > 1 ? countryName[country] : cities[0]?.city || countryName[country])
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Moving a night keeps the total: one more here takes one from another city (never below 1).
  const donor = (i) => [...cities.keys()].reverse().find((j) => j !== i && cities[j].nights > 1)
  const bump = (i, d) => {
    const other = d > 0 ? donor(i) : i + 1 < cities.length ? i + 1 : i - 1
    if (other === undefined || other < 0 || (d < 0 && cities[i].nights <= 1)) return
    setCities(cities.map((c, j) => (j === i ? { ...c, nights: c.nights + d } : j === other ? { ...c, nights: c.nights - d } : c)))
  }
  return (
    <section className="mk-body">
      <div className="mk-switch" role="tablist" aria-label="Trip timing">
        <button type="button" role="tab" aria-selected={!past} className={!past ? 'on' : ''} onClick={() => setPast(false)}>Upcoming</button>
        <button type="button" role="tab" aria-selected={past} className={past ? 'on' : ''} onClick={() => setPast(true)}>Past trip</button>
      </div>
      <h1 className="mk-h">{past ? 'When did you go?' : 'When are you going?'}</h1>
      <div className="mk-dates">
        <label>
          <span>{past ? 'Left' : 'Leave'}</span>
          <input type="date" value={start} max={past ? addDays(today, -1) : undefined} min={past ? undefined : today}
            onChange={(e) => { setStart(e.target.value); if (end && e.target.value >= end) setEnd('') }} />
        </label>
        <label>
          <span>{past ? 'Came home' : 'Come home'}</span>
          <input type="date" value={end} min={start ? addDays(start, Math.max(1, cities.length)) : undefined} max={past ? addDays(today, -1) : undefined}
            onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      {start && end && total > 0 && (
        <p className="mk-total">
          {rangeLabel(start, end)} · <b>{total} night{total === 1 ? '' : 's'}</b>
        </p>
      )}
      <label className="mk-field">
        <span>Trip name</span>
        <input value={title} maxLength={60} onChange={(e) => { setTouched(true); setTitle(e.target.value) }} placeholder="Summer in Japan" />
      </label>
      {total > 0 && (
        <>
          <p className="kicker kicker--muted">Nights in each city · at least 1</p>
          <div className="mk-nights">
            {cities.map((c, i) => (
              <div key={c.city} className="mk-night">
                <span className="mk-num">{i + 1}</span>
                <b>{c.city}</b>
                <button type="button" disabled={c.nights <= 1 || cities.length === 1} onClick={() => bump(i, -1)} aria-label={`One night less in ${c.city}`}>−</button>
                <span className="mk-n">{c.nights}</span>
                <button type="button" disabled={donor(i) === undefined} onClick={() => bump(i, 1)} aria-label={`One more night in ${c.city}`}>+</button>
              </div>
            ))}
          </div>
          <p className={`mk-tally${problem ? ' bad' : ''}`}>{problem || `All ${total} nights placed`}</p>
        </>
      )}
    </section>
  )
}

function AirportPick({ label, country, city, value, onChange }) {
  const near = useMemo(() => airportsFor(country, city).slice(0, 4), [country, city])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!value && near[0]) onChange(near[0][0])
  }, [near]) // eslint-disable-line react-hooks/exhaustive-deps
  const a = BY_CODE.get(value)
  const hits = q ? searchAirports(q, 6) : []
  return (
    <div className="mk-air">
      <p className="kicker kicker--muted">{label}</p>
      <button type="button" className="mk-air-main" onClick={() => setOpen(!open)}>
        <span className="mk-code">{value || '———'}</span>
        <span className="mk-air-name">
          <b>{a ? a[1] : 'Pick an airport'}</b>
          <small>{a ? `${a[2].split(',')[0]} · ${countryName[a[3]] || a[3]}` : city}</small>
        </span>
        <span className="mk-air-edit">Change</span>
      </button>
      {near.length > 1 && (
        <div className="mk-chips">
          {near.map((n) => (
            <button type="button" key={n[0]} className={`mk-chip${n[0] === value ? ' on' : ''}`} onClick={() => onChange(n[0])}>
              {n[0]}
            </button>
          ))}
        </div>
      )}
      {open && (
        <>
          <input className="mk-search" autoFocus placeholder="Search any airport" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`${label}: search airports`} />
          <div className="mk-list">
            {hits.map((h) => (
              <button type="button" key={h[0]} onClick={() => { onChange(h[0]); setOpen(false); setQ('') }}>
                <span className="mk-code mk-code--sm">{h[0]}</span>
                <span>{h[1]} <small>{h[2]}</small></span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function AirportsStep({ country, cities, notFlying, setNotFlying, flyIn, setFlyIn, flyOut, setFlyOut, home, setHome, past }) {
  const first = cities[0]?.city
  const last = cities.at(-1)?.city
  return (
    <section className="mk-body">
      <p className="kicker">Airports</p>
      <h1 className="mk-h">How are you getting there?</h1>
      <label className="mk-toggle">
        <span>
          <b>Not flying</b>
          <small>Driving, train or already there. Your trip gets a home base pass instead.</small>
        </span>
        <input type="checkbox" checked={notFlying} onChange={(e) => setNotFlying(e.target.checked)} />
      </label>
      {!notFlying && (
        <>
          <AirportPick label={`Fly into · ${first}`} country={country} city={first} value={flyIn} onChange={setFlyIn} />
          <AirportPick label={`Fly out of · ${last}`} country={country} city={last} value={flyOut} onChange={setFlyOut} />
          <HomeAirport value={home} onChange={setHome} past={past} />
          {flyIn && flyOut && (
            <div className="mk-pass">
              <span>{home || '•••'}</span>
              <i>✈</i>
              <span>{flyIn}</span>
              <em>{cities.length > 1 ? `${cities.length} cities` : first}</em>
              <span>{flyOut}</span>
              <i>✈</i>
              <span>{home || '•••'}</span>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function ExpensesStep({ on, setOn }) {
  return (
    <section className="mk-body">
      <p className="kicker">Expenses</p>
      <h1 className="mk-h">Splitting costs?</h1>
      <label className="mk-toggle">
        <span>
          <b>Track expenses</b>
          <small>Add what each person paid, split it any way, and see who owes whom.</small>
        </span>
        <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
      </label>
      <p className="mk-hint mk-hint--flat">
        {on ? 'Everyone who accepts your invite is added to the expenses automatically.' : 'You can turn this on later from the trip’s ⋯ menu.'}
      </p>
    </section>
  )
}

export function HomeAirport({ value, onChange, past, label }) {
  const [q, setQ] = useState('')
  const hits = q ? searchAirports(q, 5) : []
  const a = BY_CODE.get(value)
  return (
    <div className="mk-air">
      <p className="kicker kicker--muted">{label || `Your home airport${past ? '' : ' · optional'}`}</p>
      {value ? (
        <button type="button" className="mk-air-main" onClick={() => onChange('')}>
          <span className="mk-code">{value}</span>
          <span className="mk-air-name"><b>{a?.[1]}</b><small>{a?.[2]}</small></span>
          <span className="mk-air-edit">Change</span>
        </button>
      ) : (
        <>
          <input className="mk-search" placeholder="Where you fly from, like JFK" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Your home airport" />
          <div className="mk-list">
            {hits.map((h) => (
              <button type="button" key={h[0]} onClick={() => { onChange(h[0]); setQ('') }}>
                <span className="mk-code mk-code--sm">{h[0]}</span>
                <span>{h[1]} <small>{h[2]}</small></span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
