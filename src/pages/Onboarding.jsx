import { useMemo, useRef, useState } from 'react'
import { asset } from '../lib.js'
import { countries, CONTINENTS, countryName, flag, searchCountries } from '../data/countries.js'
import { useAuth } from '../auth.jsx'
import { saveOnboarding, cleanName, capFirst } from '../accounts/api.js'

const SHORT = { 'North America': 'N. America', 'South America': 'S. America' }
const WORLD = 195

// "Yaman Malik" -> "Yaman M."
export function shortName(full = '') {
  const parts = full.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`
}

// First sign-in: welcome, home country, countries visited, leaderboard opt-in.
// With `edit`, skips the welcome and saves straight back to the profile.
export default function Onboarding({ edit = false }) {
  const auth = useAuth()
  const p = auth.profile || {}
  const meta = auth.user?.user_metadata || {}
  const [step, setStep] = useState(edit ? 1 : 0)
  const [name, setName] = useState(p.display_name || shortName(meta.full_name || meta.name || ''))
  const [home, setHome] = useState(p.home_country || '')
  const [picked, setPicked] = useState(() => new Set(p.countries || []))
  const [isPublic, setPublic] = useState(p.show_on_leaderboard ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const first = name.split(' ')[0]

  const toggle = (c) =>
    setPicked((s) => {
      const n = new Set(s)
      n.has(c) ? n.delete(c) : n.add(c)
      return n
    })

  function next() {
    setError('')
    if (step === 1) {
      if (name.trim().length < 2) return setError('Add a display name (2 to 32 characters).')
      if (!home) return setError('Pick your home country.')
      setPicked((s) => new Set([...s, home]))
    }
    if (step === 2 && !picked.size) return setError('Pick at least one country.')
    if (step < 3) return setStep(step + 1)
    finish()
  }

  async function finish() {
    setBusy(true)
    try {
      await saveOnboarding({ name: cleanName(name).slice(0, 32), home, countries: [...picked], isPublic })
      await auth.reloadProfile()
      window.location.hash = edit ? '#/leaderboard' : '#/'
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (step === 0) return <Welcome first={first} onGo={() => setStep(1)} />

  return (
    <main className="onb">
      <div className="onb-top">
        <button type="button" className="onb-back" onClick={() => (step === 1 ? (edit ? history.back() : setStep(0)) : setStep(step - 1))} aria-label="Back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div className="onb-bars" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <span key={i} className={i <= step ? 'on' : ''} />
          ))}
        </div>
        <span className="mono-label">{step} / 3</span>
      </div>

      {step === 1 && <HomeStep name={name} setName={setName} home={home} setHome={setHome} />}
      {step === 2 && <WorldStep picked={picked} toggle={toggle} home={home} />}
      {step === 3 && <PublicStep name={name} home={home} count={picked.size} isPublic={isPublic} setPublic={setPublic} />}

      <div className="onb-foot">
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="login-cta" onClick={next} disabled={busy}>
          {busy ? 'Saving…' : step === 3 ? (edit ? 'Save' : 'Finish') : 'Continue'}
        </button>
      </div>
    </main>
  )
}

function Welcome({ first, onGo }) {
  const steps = [
    ['Where you call home', '10s'],
    ['Countries you’ve been to', '30s'],
    ['Join the leaderboard (optional)', '5s'],
  ]
  return (
    <main className="welcome">
      <img className="welcome-photo" src={asset('img/zhangjiajie.jpg')} alt="" />
      <div className="welcome-body">
        <p className="kicker">Account created</p>
        <h1>Welcome aboard{first ? `, ${first}` : ''}.</h1>
        <p className="login-lede">Three quick questions and you’re on the board. Takes under a minute.</p>
        <ol className="welcome-steps">
          {steps.map(([t, time], i) => (
            <li key={t}>
              <span className="welcome-n">{i + 1}</span>
              <span className="welcome-t">{t}</span>
              <span className="welcome-time">{time}</span>
            </li>
          ))}
        </ol>
        <button type="button" className="login-cta" onClick={onGo}>
          Let’s go
        </button>
      </div>
    </main>
  )
}

function HomeStep({ name, setName, home, setHome }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const s = q.trim()
    const top = ['US', 'CA', 'GB', 'PK']
    if (!s) return [...top.map((c) => countries.find((x) => x[0] === c)), ...(home && !top.includes(home) ? [countries.find((x) => x[0] === home)] : [])]
    return searchCountries(s).slice(0, 8)
  }, [q, home])
  return (
    <section className="onb-step">
      <h1>Where are you from?</h1>
      <p className="login-lede">Your home country shows as a flag next to your name.</p>
      <label className="onb-field">
        Display name
        <input value={name} onChange={(e) => setName(capFirst(e.target.value))} maxLength={32} autoComplete="nickname" />
      </label>
      <label className="onb-field">
        Home country
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search countries" autoComplete="country-name" />
      </label>
      <div className="onb-list" role="radiogroup" aria-label="Home country">
        {list.map(([c, n]) => (
          <button key={c} type="button" role="radio" aria-checked={home === c} className="onb-row" onClick={() => setHome(c)}>
            <span className="onb-flag">{flag(c)}</span>
            <span className="onb-name">{n}</span>
            <span className={`onb-check${home === c ? ' on' : ''}`} aria-hidden="true">
              {home === c ? '✓' : ''}
            </span>
          </button>
        ))}
        {!list.length && <p className="onb-none">No country matches “{q}”.</p>}
      </div>
    </section>
  )
}

export function WorldStep({ picked, toggle, home }) {
  const homeCont = countries.find((c) => c[0] === home)?.[2]
  const [tab, setTab] = useState(homeCont || 'Asia')
  const [q, setQ] = useState('')
  const sel = countries.filter(([c]) => picked.has(c))
  const conts = new Set(sel.map((c) => c[2]).filter((c) => c !== 'Antarctica')).size
  const count = picked.size
  const R = 36
  const C = 2 * Math.PI * R
  const s = q.trim()
  const rows = s ? searchCountries(s) : countries.filter((c) => c[2] === tab)
  const input = useRef(null)
  // Ticking a row from search results keeps the keyboard up and selects the text, so the next country can be typed straight away.
  const keep = (e) => {
    if (s) e.preventDefault()
  }
  const pick = (c) => {
    toggle(c)
    if (s && input.current) {
      input.current.focus()
      input.current.select()
    }
  }
  return (
    <section className="onb-step onb-step--fill">
      <h1>Your world so far</h1>
      <div className="world-card">
        <svg width="86" height="86" viewBox="0 0 86 86" aria-hidden="true">
          <circle cx="43" cy="43" r={R} fill="none" stroke="#262b38" strokeWidth="8" />
          <circle
            className="world-ring"
            cx="43"
            cy="43"
            r={R}
            fill="none"
            stroke="#e9b44c"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - Math.min(1, Math.max(count ? 0.03 : 0, count / WORLD)))}
            transform="rotate(-90 43 43)"
          />
          <text x="43" y="49" textAnchor="middle" className="world-num">
            {count}
          </text>
        </svg>
        <span>
          <strong>
            {count} of {WORLD} countries
          </strong>
          <span>
            {conts} of 6 continents · {Math.round((count / WORLD) * 100)}% of the world
          </span>
        </span>
      </div>
      <label className="onb-search">
        <span className="sr-only">Search countries</span>
        <input ref={input} type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search 249 countries" />
      </label>
      {!s && (
        <div className="world-tabs" role="tablist" aria-label="Continents">
          {CONTINENTS.map((c) => (
            <button key={c} type="button" role="tab" aria-selected={tab === c} onClick={() => setTab(c)}>
              {SHORT[c] || c} <span>{sel.filter((x) => x[2] === c).length}</span>
            </button>
          ))}
        </div>
      )}
      <div className="onb-list onb-list--scroll">
        {rows.map(([c, n]) => (
          <button key={c} type="button" role="checkbox" aria-checked={picked.has(c)} className="onb-row" onMouseDown={keep} onClick={() => pick(c)}>
            <span className="onb-flag">{flag(c)}</span>
            <span className="onb-name">{n}</span>
            <span className={`onb-box${picked.has(c) ? ' on' : ''}`} aria-hidden="true">
              {picked.has(c) ? '✓' : ''}
            </span>
          </button>
        ))}
        {!rows.length && <p className="onb-none">No country matches “{q}”.</p>}
      </div>
    </section>
  )
}

export function PublicStep({ name, home, count, isPublic, setPublic }) {
  return (
    <section className="onb-step">
      <h1>Join the leaderboard?</h1>
      <p className="login-lede">Only your display name, home flag and the countries you picked are shown. Never your email.</p>
      <div className="lb-preview">
        <span className="lb-preview-name">
          {name} {flag(home)}
        </span>
        <span className="lb-preview-n">{count}</span>
      </div>
      <button type="button" role="switch" aria-checked={isPublic} className="onb-switch" onClick={() => setPublic(!isPublic)}>
        <span>Show me on the public leaderboard</span>
        <span className={`switch${isPublic ? ' on' : ''}`} aria-hidden="true">
          <span />
        </span>
      </button>
      <p className="onb-note">You can change this any time from your account menu. {countryName[home] ? `Home: ${countryName[home]}.` : ''}</p>
    </section>
  )
}
