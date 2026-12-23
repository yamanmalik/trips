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
import { Badge, DeleteAccount } from '../components/SignIn.jsx'
import { AddPersonIcon, PersonLink, RequestCard } from '../components/Friends.jsx'
import { Face } from '../itineraries/Face.jsx'
import { firstName, nCountries, setFlightsVisibility } from '../accounts/friends.js'
import * as acct from '../accounts/api.js'
import { respondInvite } from '../itineraries/api.js'
import { rangeLabel } from '../itineraries/plan.js'

// Trip invites (design 8): a card per invite with Ignore and View trip.
function TripInvites() {
  const auth = useAuth()
  const rows = auth.social.invites
  const [busy, setBusy] = useState(null)
  if (!rows.length) return null
  async function ignore(r) {
    setBusy(r.itinerary_id)
    try {
      await respondInvite(r.itinerary_id, false)
      await auth.reloadSocial()
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <p className="prof-sec">Trip invites</p>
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
  const rows = auth.social.joins
  const [busy, setBusy] = useState(null)
  if (!rows.length) return null
  async function answer(r, ok) {
    setBusy(r.id)
    try {
      await acct.respondTripRequest(r.id, ok)
      await auth.reloadSocial()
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

// Friend requests to answer. An accepted one stays on screen as "You're friends now".
function FriendRequests() {
  const auth = useAuth()
  const waiting = auth.social.friends.filter((f) => f.relation === 'in')
  const [accepted, setAccepted] = useState([])
  const rows = [...accepted, ...waiting.filter((w) => !accepted.some((a) => a.username === w.username))]
  if (!rows.length) return null
  return (
    <>
      <p className="prof-sec prof-sec--n">
        Friend requests {waiting.length > 0 && <span className="badge badge--inline">{waiting.length}</span>}
      </p>
      <div className="prof-list">
        {rows.map((p) => (
          <RequestCard key={p.username} p={p} onAnswered={(who, r) => r === 'friend' && setAccepted((x) => [...x, who])} />
        ))}
      </div>
    </>
  )
}

// People on my trips who aren't friends here yet: with an account (tap to add) or without one.
function useTripMates(friends) {
  const auth = useAuth()
  const [names, setNames] = useState(null) // { tripId: { memberId: username } }
  const mine = trips.filter((t) => auth.canSee(t.id))
  const key = mine.map((t) => t.id).join()
  useEffect(() => {
    let live = true
    Promise.all(mine.map((t) => acct.tripMemberUsernames(t.id).then((rows) => [t.id, Object.fromEntries(rows.map((r) => [r.member_id, r.username]))])))
      .then((x) => live && setNames(Object.fromEntries(x)))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    if (!names) return []
    const known = new Set(friends.map((f) => f.username))
    const map = new Map()
    for (const t of mine)
      for (const person of t.participants || []) {
        if (person.id === auth.memberOf(t.id)) continue
        const username = names[t.id]?.[person.id] || map.get(person.id)?.username
        map.set(person.id, { ...person, username, trips: [...(map.get(person.id)?.trips || []), t.title || t.id] })
      }
    return [...map.values()].filter((m) => !known.has(m.username))
  }, [names, friends, key]) // eslint-disable-line react-hooks/exhaustive-deps
}

export default function Profile() {
  const { auth, p, name, photo } = useMe()
  const social = auth.social.friends
  const friends = useMemo(() => social.filter((f) => f.relation === 'friend'), [social])
  const mates = useTripMates(friends)
  const [board, setBoard] = useState(null)
  useEffect(() => {
    leaderboard(100).then(setBoard).catch(() => setBoard([]))
    auth.reloadSocial()
  }, [])
  const mine = trips.filter((t) => auth.canSee(t.id))
  const next = mine.filter((t) => !isPast(t)).sort((a, b) => a.start.localeCompare(b.start))[0]
  const visited = p.countries || []
  const conts = new Set(countries.filter(([c]) => visited.includes(c)).map((c) => c[2]).filter((c) => c !== 'Antarctica')).size
  const pct = Math.min(1, visited.length / WORLD)

  return (
    <main className="prof">
      <div className="prof-cover">
        <img src={asset(next?.image || 'img/zhangjiajie.jpg')} alt="" />
        <div className="prof-top">
          <a className="prof-icon" href="#/" aria-label="Back to trips">
            ‹
          </a>
          <span className="prof-top-r">
          <a
            className={`prof-icon prof-bell${auth.pending ? ' on' : ''}`}
            href="#/profile"
            onClick={(e) => {
              e.preventDefault()
              document.getElementById('waiting')?.scrollIntoView({ behavior: 'smooth' })
            }}
            aria-label={auth.pending ? `${auth.pending} waiting for you` : 'Nothing waiting for you'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
            <Badge n={auth.pending} />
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

        <div id="waiting" className="prof-waiting">
          <FriendRequests />
          <TripInvites />
          <Requests />
        </div>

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

        <div className="prof-row">
          <p className="prof-sec">Friends</p>
          <a className="prof-find" href="#/friends">
            <AddPersonIcon /> Find friends
          </a>
        </div>
        {friends.length ? (
          <div className="prof-friends">
            {friends.map((f) => (
              <a key={f.username} className="prof-friend" href={`#/u/${encodeURIComponent(f.username)}`}>
                <Face p={f} size={36} />
                <span>
                  <b>
                    {firstName(f)} {flag(f.home_country)}
                  </b>
                  <small>{f.countries != null ? nCountries(f.countries) : `@${f.username}`}</small>
                </span>
              </a>
            ))}
          </div>
        ) : (
          <p className="prof-empty">No friends yet. Search for someone by username to add them.</p>
        )}

        {mates.length > 0 && (
          <>
            <p className="prof-sec">Also on your trips</p>
            <div className="prof-list">
              {mates.map((m) => {
                const p = { username: m.username, display_name: m.name, home_country: m.country }
                return (
                  <div key={m.id} className="fp-row">
                    {m.username ? (
                      <PersonLink p={p} sub={m.trips.join(', ')} />
                    ) : (
                      <span className="fp-link">
                        <span className="av av--md" style={{ background: avatarColor(m.id) }}>
                          {m.initials}
                        </span>
                        <span>
                          <b>
                            {m.name} {flag(m.country)}
                          </b>
                          <small>{m.trips.join(', ')} · not linked to an account yet</small>
                        </span>
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}

        {!auth.user && <p className="prof-empty">Sign in to see your profile.</p>}
      </div>
    </main>
  )
}

const FLIGHT_CHOICES = [
  ['everyone', 'Everyone', 'Anyone signed in to TripPlanner'],
  ['friends', 'Friends', 'Only people you’re friends with'],
  ['me', 'Only me', 'Hidden on your profile'],
]

// #/visibility: who sees your flights and countries.
export function Visibility() {
  const { auth, p, name } = useMe()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const now = p.flights_visibility || 'friends'
  async function pick(value) {
    setBusy(true)
    setError('')
    try {
      await setFlightsVisibility(value)
      await auth.reloadProfile()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function togglePublic() {
    setBusy(true)
    try {
      await saveOnboarding({ name: p.display_name || name, home: p.home_country, countries: p.countries || [], isPublic: p.show_on_leaderboard === false })
      await auth.reloadProfile()
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="prof-page">
      <a className="back-link" href="#/settings">
        ‹ Settings
      </a>
      <h1 className="prof-title">Privacy</h1>
      <p className="prof-sec">Who can see my flights</p>
      <div className="prof-list" role="radiogroup" aria-label="Who can see my flights">
        {FLIGHT_CHOICES.map(([v, label, sub]) => (
          <button key={v} type="button" role="radio" aria-checked={now === v} disabled={busy} onClick={() => now !== v && pick(v)}>
            <span>
              {label}
              <small>{sub}</small>
            </span>
            <span className={`prof-radio${now === v ? ' on' : ''}`} aria-hidden="true" />
          </button>
        ))}
      </div>
      <p className="prof-empty">
        Others only see routes and totals. Dates, flight numbers and upcoming flights always stay private. A flight saved without a date counts as already flown.
      </p>
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      <p className="prof-sec">Countries</p>
      <div className="prof-list">
        <button type="button" role="switch" aria-checked={p.show_on_leaderboard !== false} onClick={togglePublic} disabled={busy}>
          <span>
            Show me on the leaderboard<small>Your countries show on your profile too</small>
          </span>
          <span className={`prof-switch${p.show_on_leaderboard !== false ? ' on' : ''}`} aria-hidden="true" />
        </button>
      </div>
    </main>
  )
}

export function Settings() {
  const { auth, p, name } = useMe()
  const [confirm, setConfirm] = useState(false)
  const google = (auth.user?.app_metadata?.providers || []).includes('google')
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
        <a href="#/visibility">
          <span>
            Who can see your profile<small>Flights: {FLIGHT_CHOICES.find((c) => c[0] === (p.flights_visibility || 'friends'))[1].toLowerCase()}</small>
          </span>
          <i>›</i>
        </a>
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
