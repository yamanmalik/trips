import { useEffect, useMemo, useState } from 'react'
import { trips } from '../data/trips.js'
import { asset, isPast } from '../lib.js'
import { avatarColor } from '../components/Avatar.jsx'
import { useAuth } from '../auth.jsx'
import { leaderboard, saveOnboarding, changeEmail, cleanName, capFirst } from '../accounts/api.js'
import { signOut } from '../expenses/api.js'
import { countries, countryName, flag, searchCountries } from '../data/countries.js'
import RankTile from '../components/RankTile.jsx'
import UsernameField from '../components/UsernameField.jsx'
import { DeleteAccount } from '../components/SignIn.jsx'
import * as acct from '../accounts/api.js'
import { myInvites, respondInvite } from '../itineraries/api.js'
import { rangeLabel } from '../itineraries/plan.js'

// Trip invites (design 8): a card per invite with Ignore and View trip.
function TripInvites({ rows, setRows }) {
  const [busy, setBusy] = useState(null)
  if (!rows.length) return null
  async function ignore(r) {
    setBusy(r.itinerary_id)
    try {
      await respondInvite(r.itinerary_id, false)
      setRows((x) => x.filter((y) => y.itinerary_id !== r.itinerary_id))
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <p className="prof-sec" id="invites">Trip invites</p>
      {rows.map((r) => (
        <div key={r.itinerary_id} className="tinv" style={{ background: r.cover?.color || 'var(--card)' }}>
          {r.cover?.thumb && <img src={r.cover.thumb} alt="" />}
          <div className="tinv-shade" />
          <div className="tinv-copy">
            <small>{r.inviter_name.split(' ')[0]} invited you</small>
            <b>{r.title} {flag(r.country)}</b>
            <span>{rangeLabel(r.start_date, r.end_date)} · {r.stops.map((x) => x.city).join(' → ')}</span>
            <div className="tinv-act">
              <button type="button" className="req-no" disabled={busy === r.itinerary_id} onClick={() => ignore(r)}>Ignore</button>
              <a className="req-yes" href={`#/t/${r.itinerary_id}`}>View trip</a>
            </div>
          </div>
        </div>
      ))}
    </>
  )
}

function Requests() {
  const auth = useAuth()
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(null)
  useEffect(() => {
    acct.requestsForMyTrips().then(setRows).catch(() => {})
  }, [])
  if (!rows.length) return null
  async function answer(r, ok) {
    setBusy(r.id)
    try {
      await acct.respondTripRequest(r.id, ok)
      setRows((x) => x.filter((y) => y.id !== r.id))
      auth.refresh()
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <p className="prof-sec">Requests to join</p>
      <div className="prof-list">
        {rows.map((r) => (
          <div key={r.id} className="req-row">
            <span>
              <b>
                {r.display_name} {flag(r.home_country)}
              </b>
              <small>
                {r.username ? `@${r.username} · ` : ''}wants to join {trips.find((t) => t.id === r.trip_id)?.title || r.trip_id}
              </small>
            </span>
            <button type="button" className="req-no" disabled={busy === r.id} onClick={() => answer(r, false)}>
              Decline
            </button>
            <button type="button" className="req-yes" disabled={busy === r.id} onClick={() => answer(r, true)}>
              Accept
            </button>
          </div>
        ))}
      </div>
    </>
  )
}

const WORLD = 195
const initialsOf = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

function useMe() {
  const auth = useAuth()
  const meta = auth.user?.user_metadata || {}
  const p = auth.profile || {}
  const name = p.display_name || meta.full_name || meta.name || ''
  return { auth, meta, p, name, photo: meta.avatar_url }
}

// People who share at least one trip with you (from the trip lists), with the trips you share.
function useFriends() {
  const auth = useAuth()
  return useMemo(() => {
    const map = new Map()
    for (const t of trips) {
      const me = auth.memberOf(t.id)
      if (!me) continue
      for (const person of t.participants || []) {
        if (person.id === me) continue
        const f = map.get(person.id) || { ...person, trips: [] }
        f.trips.push(t.title || t.id)
        map.set(person.id, f)
      }
    }
    return [...map.values()]
  }, [auth])
}

export default function Profile() {
  const { auth, p, name, photo } = useMe()
  const friends = useFriends()
  const [board, setBoard] = useState(null)
  const [invites, setInvites] = useState([])
  useEffect(() => {
    leaderboard(100).then(setBoard).catch(() => setBoard([]))
    myInvites().then(setInvites).catch(() => {})
  }, [])
  const mine = trips.filter((t) => auth.canSee(t.id))
  const next = mine.filter((t) => !isPast(t)).sort((a, b) => a.start.localeCompare(b.start))[0]
  const visited = p.countries || []
  const conts = new Set(countries.filter(([c]) => visited.includes(c)).map((c) => c[2]).filter((c) => c !== 'Antarctica')).size
  const pct = Math.min(1, visited.length / WORLD)
  const first = (n) => (n || '').split(' ')[0].toLowerCase()
  const countFor = (f) => board?.find((r) => first(r.display_name) === first(f.name))?.countries

  return (
    <main className="prof">
      <div className="prof-cover">
        <img src={asset(next?.image || 'img/zhangjiajie.jpg')} alt="" />
        <div className="prof-top">
          <a className="prof-icon" href="#/" aria-label="Back to trips">
            ‹
          </a>
          <span className="prof-top-r">
          <a className={`prof-icon prof-bell${invites.length ? ' on' : ''}`} href="#/profile" onClick={(e) => { e.preventDefault(); document.getElementById('invites')?.scrollIntoView({ behavior: 'smooth' }) }} aria-label={invites.length ? `${invites.length} trip invites` : 'No new invites'}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
          </a>
          <a className="prof-icon" href="#/settings" aria-label="Settings">
            ⚙︎
          </a>
          </span>
        </div>
      </div>
      <div className="prof-body">
        <div className="prof-head">
          <span className="prof-ring" style={{ '--pct': `${Math.max(pct, visited.length ? 0.03 : 0) * 100}%` }}>
            {photo ? <img src={photo} alt="" referrerPolicy="no-referrer" /> : <span className="prof-av">{initialsOf(name)}</span>}
          </span>
          <div className="prof-who">
            <h1>
              {name} <span className="prof-flag">{flag(p.home_country)}</span>
            </h1>
            <p>
              {p.username ? `@${p.username} · ` : ''}
              {visited.length} {visited.length === 1 ? 'country' : 'countries'} · {conts} {conts === 1 ? 'continent' : 'continents'}
            </p>
          </div>
        </div>

        <TripInvites rows={invites} setRows={setInvites} />
        <Requests />

        <RankTile board={board} profile={p} href="#/leaderboard" />

        <div className="prof-stats">
          <div>
            <b>{mine.length}</b>
            <span>Trips</span>
          </div>
          <div>
            <b>{friends.length}</b>
            <span>Friends</span>
          </div>
          <div>
            <b>{Math.round(pct * 100)}%</b>
            <span>Of world</span>
          </div>
        </div>

        <p className="prof-sec">Friends</p>
        {friends.length ? (
          <div className="prof-friends">
            {friends.map((f) => (
              <div key={f.id} className="prof-friend">
                <span className="av av--md" style={{ background: avatarColor(f.id) }}>
                  {f.initials}
                </span>
                <span>
                  <b>
                    {f.name.split(' ')[0]} {flag(f.country)}
                  </b>
                  <small>{countFor(f) != null ? `${countFor(f)} countries` : f.trips.join(', ')}</small>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="prof-empty">When you’re added to a trip, the people on it show up here.</p>
        )}

        {!auth.user && <p className="prof-empty">Sign in to see your profile.</p>}
      </div>
    </main>
  )
}

export function Settings() {
  const { auth, p, name } = useMe()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const google = (auth.user?.app_metadata?.providers || []).includes('google')
  async function togglePublic() {
    setBusy(true)
    try {
      await saveOnboarding({ name: p.display_name || name, home: p.home_country, countries: p.countries || [], isPublic: p.show_on_leaderboard === false })
      await auth.reloadProfile()
    } finally {
      setBusy(false)
    }
  }
  const email = auth.user?.email || ''
  return (
    <main className="prof-page">
      <a className="back-link" href="#/profile">
        ‹ Profile
      </a>
      <h1 className="prof-title">Settings</h1>
      <p className="prof-sec">Account</p>
      <div className="prof-list">
        <a href="#/account">
          <span>
            Name and username<small>{name}{p.username ? ` · @${p.username}` : ''}</small>
          </span>
          <i>›</i>
        </a>
        <a href="#/account">
          <span>
            Email<small>{email}{google ? ' · signed in with Google' : ''}</small>
          </span>
          <i>›</i>
        </a>
        <a href="#/account">
          <span>
            Home country<small>{p.home_country ? `${flag(p.home_country)} ${countryName[p.home_country]}` : 'Not set'}</small>
          </span>
          <i>›</i>
        </a>
        <a href="#/countries">
          <span>
            Countries visited<small>{(p.countries || []).length} countries</small>
          </span>
          <i>›</i>
        </a>
      </div>
      <p className="prof-sec">Privacy</p>
      <div className="prof-list">
        <button type="button" role="switch" aria-checked={p.show_on_leaderboard !== false} onClick={togglePublic} disabled={busy}>
          <span>Show me on the leaderboard</span>
          <span className={`prof-switch${p.show_on_leaderboard !== false ? ' on' : ''}`} aria-hidden="true" />
        </button>
        <a href="#/password">
          <span>
            Password<small>{google ? 'Add one to also sign in with email' : 'Change your password'}</small>
          </span>
          <i>›</i>
        </a>
      </div>
      <div className="prof-list">
        <button type="button" className="prof-center" onClick={() => signOut().then(() => (window.location.hash = '#/'))}>
          Sign out
        </button>
      </div>
      <div className="prof-list">
        <button type="button" className="prof-center prof-danger" onClick={() => setConfirm(true)}>
          Delete account
        </button>
      </div>
      {confirm && <DeleteAccount onClose={() => setConfirm(false)} />}
    </main>
  )
}

export function Account() {
  const { auth, p, name } = useMe()
  const [display, setDisplay] = useState(name)
  const [username, setUsername] = useState(p.username || '')
  const [nameFree, setNameFree] = useState(false)
  const [email, setEmail] = useState(auth.user?.email || '')
  const [home, setHome] = useState(p.home_country || '')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const sameUser = username.trim().toLowerCase() === (p.username || '').toLowerCase()
  const results = q.trim() ? searchCountries(q).slice(0, 6) : []

  async function save(e) {
    e.preventDefault()
    setError('')
    setMsg('')
    const n = cleanName(display)
    if (!/^\p{L}[\p{L} .-]{1,39}$/u.test(n)) return setError('Your leaderboard name can use letters, spaces, dashes and dots (Yaman M.).')
    if (!sameUser && !nameFree) return setError('Pick a username that isn’t taken.')
    setBusy(true)
    try {
      await saveOnboarding({ name: n, home: home || p.home_country, countries: p.countries || [], isPublic: p.show_on_leaderboard !== false })
      if (!sameUser) await acct.setMyUsername(username)
      const notes = ['Saved.']
      if (email.trim().toLowerCase() !== (auth.user?.email || '').toLowerCase()) {
        await changeEmail(email)
        notes.push(`Check ${email.trim()} for a link. Your email changes once you tap it.`)
      }
      await auth.reloadProfile()
      setMsg(notes.join(' '))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="prof-page">
      <a className="back-link" href="#/settings">
        ‹ Settings
      </a>
      <h1 className="prof-title">Account</h1>
      <form className="login-form prof-form" onSubmit={save} noValidate>
        <label className="prof-field">
          <span>Name on the leaderboard</span>
          <input value={display} onChange={(e) => setDisplay(capFirst(e.target.value))} maxLength={40} autoComplete="name" />
        </label>
        <div className="prof-field">
          <span>Username</span>
          {sameUser ? (
            <label className="username-field username-field--free">
              <span className="username-box">
                <span aria-hidden="true">@</span>
                <input value={username} onChange={(e) => setUsername(e.target.value.replace(/\s/g, ''))} autoCapitalize="none" spellCheck={false} maxLength={30} />
              </span>
            </label>
          ) : (
            <UsernameField value={username} onChange={setUsername} onStatus={setNameFree} />
          )}
        </div>
        <label className="prof-field">
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
        </label>
        <div className="prof-field">
          <span>Home country</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={home ? `${flag(home)} ${countryName[home]}` : 'Search countries'} />
          {results.length > 0 && (
            <div className="onb-list">
              {results.map(([c, n]) => (
                <button key={c} type="button" className="onb-row" onClick={() => (setHome(c), setQ(''))}>
                  <span className="onb-flag">{flag(c)}</span>
                  <span className="onb-name">{n}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <a className="prof-link" href="#/countries">
          Countries visited · {(p.countries || []).length} ›
        </a>
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        {msg && (
          <p className="prof-ok" role="status">
            {msg}
          </p>
        )}
        <button type="submit" className="login-cta" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </main>
  )
}
