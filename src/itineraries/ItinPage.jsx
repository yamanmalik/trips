// A trip someone made: cover photo, boarding pass, day-by-day plan, invites.
// Invited people see a preview and Accept / Ignore; plans unlock after they accept.
import { useCallback, useEffect, useState } from 'react'
import { countryName, flag } from '../data/countries.js'
import { Sheet } from '../expenses/ui.jsx'
import { useAuth } from '../auth.jsx'
import * as api from './api.js'
import { KIND, KINDS, cityForDays, fmtDay, isPastTrip, rangeLabel, sortEntries, tripDays } from './plan.js'
import { HomeAirport } from './CreateTrip.jsx'
import InviteSheet from './InviteSheet.jsx'
import { Cover, Face } from './Face.jsx'
import { Chevron } from '../components/Icons.jsx'

function Credit({ cover }) {
  if (!cover?.photographer) return null
  return (
    <a className="it-credit" href={cover.pexels_url || 'https://www.pexels.com'} target="_blank" rel="noopener noreferrer">
      Photo: {cover.photographer} · Pexels
    </a>
  )
}

export default function ItinPage({ id }) {
  const auth = useAuth()
  const [trip, setTrip] = useState(undefined)
  const [people, setPeople] = useState([])
  const [entries, setEntries] = useState([])
  const [error, setError] = useState('')
  const [day, setDay] = useState(null)
  const [editing, setEditing] = useState(null) // entry being added or edited
  const [sheet, setSheet] = useState(null) // 'invite' | 'cover' | 'more'

  const load = useCallback(async () => {
    try {
      const [t, ppl] = await Promise.all([api.getItinerary(id), api.itineraryPeople(id)])
      setTrip(t)
      setPeople(ppl || [])
      const me = (ppl || []).find((p) => p.is_me)
      if (t && me?.status === 'accepted') setEntries(await api.listEntries(id))
    } catch (e) {
      setError(e.message)
      setTrip(null)
    }
  }, [id])
  useEffect(() => {
    load()
  }, [load])

  if (trip === undefined) return <div className="boot" role="status"><span className="boot-dot" /></div>
  if (!trip)
    return (
      <main className="it-empty">
        <a className="back-link" href="#/">‹ Trips</a>
        <h1>This trip isn’t shared with you</h1>
        <p>{error || 'Ask whoever made it to invite you, or open their invite link.'}</p>
      </main>
    )

  const me = people.find((p) => p.is_me)
  const owner = people.find((p) => p.role === 'owner')
  const isOwner = trip.owner === auth.user?.id
  if (me?.status !== 'accepted') return <Invited trip={trip} owner={owner} people={people} me={me} onDone={load} />

  const days = tripDays(trip.start_date, trip.end_date)
  const cityOn = cityForDays(trip)
  const sel = day && days.includes(day) ? day : days[0]
  const list = sortEntries(entries.filter((e) => e.day === sel))
  const going = people.filter((p) => p.status === 'accepted')
  const past = isPastTrip(trip)

  async function saveEntry(e) {
    const row = await api.saveEntry(trip.id, e)
    setEntries((xs) => (e.id ? xs.map((x) => (x.id === row.id ? row : x)) : [...xs, row]))
    setEditing(null)
  }
  async function removeEntry(e) {
    await api.deleteEntry(e.id)
    setEntries((xs) => xs.filter((x) => x.id !== e.id))
    setEditing(null)
  }

  return (
    <main className="it">
      <Cover trip={trip}>
        <div className="it-cover-top">
          <a className="it-round" href="#/" aria-label="Back to trips">‹</a>
          <span className="it-cover-actions">
            {isOwner && <button type="button" className="it-pill" onClick={() => setSheet('cover')}>Change cover</button>}
            <button type="button" className="it-round" onClick={() => setSheet('more')} aria-label="More">⋯</button>
          </span>
        </div>
        <div className="it-cover-copy">
          <p className="kicker">{flag(trip.country)} {countryName[trip.country]}{past ? ' · Past trip' : ''}</p>
          <h1>{trip.title}</h1>
          <p className="it-cover-meta">{rangeLabel(trip.start_date, trip.end_date)} · {days.length - 1} nights</p>
          <div className="it-cover-row">
            <span className="it-faces">{going.slice(0, 5).map((p) => <Face key={p.user_id} p={p} size={30} />)}</span>
            <button type="button" className="it-invite-btn" onClick={() => setSheet('invite')}>+ Invite</button>
          </div>
        </div>
        <Credit cover={trip.cover} />
      </Cover>

      <div className="it-body">
        <Pass trip={trip} me={me} />

        {trip.expenses && (
          <a className="it-costs" href={`#/t/${trip.id}/expenses`}>
            <span className="it-kind" aria-hidden="true">🧾</span>
            <span>
              <b>Expenses</b>
              <small>Split costs and settle up</small>
            </span>
            <Chevron />
          </a>
        )}

        <div className="it-route">
          {trip.stops.map((s, i) => (
            <span key={i}>{i > 0 && <i>→</i>}<b>{s.city}</b> <small>{s.nights}n</small></span>
          ))}
        </div>

        <div className="it-days" role="tablist" aria-label="Days">
          {days.map((d, i) => (
            <button key={d} type="button" role="tab" aria-selected={d === sel} className={d === sel ? 'on' : ''} onClick={() => setDay(d)}>
              <small>Day {i + 1}</small>
              <b>{fmtDay(d, { day: 'numeric' })}</b>
              <small>{fmtDay(d, { weekday: 'short' })}</small>
              {entries.some((e) => e.day === d) && <i className="it-dot" />}
            </button>
          ))}
        </div>

        <div className="it-dayhead">
          <div>
            <p className="kicker kicker--muted">{fmtDay(sel, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            <h2>{cityOn[sel]}</h2>
          </div>
          <button type="button" className="it-add" onClick={() => setEditing({ day: sel, kind: 'activity', name: '' })}>+ Add</button>
        </div>

        {list.length ? (
          <ol className="it-entries">
            {list.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => setEditing(e)}>
                  <span className={`it-kind it-kind--${e.kind}`}>{KIND[e.kind]?.emoji}</span>
                  <span className="it-entry-main">
                    <small>{KIND[e.kind]?.label}{e.at ? ` · ${e.at.slice(0, 5)}` : ''}</small>
                    <b>{e.name}</b>
                    {e.place && <span>{e.place}</span>}
                    {e.note && <em>{e.note}</em>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <div className="it-blank">
            <p>Nothing planned yet. Start with a sunrise, a meal or a photo spot.</p>
            <div className="mk-chips">
              {KINDS.slice(0, 7).map(([k, l, em]) => (
                <button key={k} type="button" className="mk-chip" onClick={() => setEditing({ day: sel, kind: k, name: '' })}>
                  {em} {l}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {editing && <EntrySheet entry={editing} days={days} cityOn={cityOn} onClose={() => setEditing(null)} onSave={saveEntry} onDelete={removeEntry} />}
      {sheet === 'invite' && <InviteSheet trip={trip} people={people} isOwner={isOwner} onClose={() => setSheet(null)} onChanged={load} />}
      {sheet === 'cover' && <CoverSheet trip={trip} onClose={() => setSheet(null)} onSaved={(t) => { setTrip({ ...trip, cover: t }); setSheet(null) }} />}
      {sheet === 'more' && <MoreSheet trip={trip} me={me} isOwner={isOwner} onClose={() => setSheet(null)} onChanged={load} />}
    </main>
  )
}

function Pass({ trip, me }) {
  const home = me?.home_airport
  if (trip.not_flying)
    return (
      <div className="it-pass it-pass--home">
        <span className="kicker">Home base</span>
        <b>{trip.stops[0].city}</b>
        <small>{trip.stops.length > 1 ? `then ${trip.stops.slice(1).map((s) => s.city).join(', ')}` : 'No flights on this trip'}</small>
      </div>
    )
  return (
    <div className="it-pass">
      <div>
        <small>From</small>
        <b>{home || '···'}</b>
      </div>
      <i>✈</i>
      <div>
        <small>Into</small>
        <b>{trip.fly_in}</b>
      </div>
      <span className="it-pass-cut" />
      <div>
        <small>Out of</small>
        <b>{trip.fly_out}</b>
      </div>
      <i>✈</i>
      <div>
        <small>Home</small>
        <b>{home || '···'}</b>
      </div>
    </div>
  )
}

function Invited({ trip, owner, people, me, onDone }) {
  const [home, setHome] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function answer(ok) {
    setBusy(true)
    try {
      await api.respondInvite(trip.id, ok, ok ? home : null)
      if (ok) onDone()
      else window.location.hash = '#/profile'
    } catch (e) {
      setErr(e.message)
      setBusy(false)
    }
  }
  const going = people.filter((p) => p.status === 'accepted')
  return (
    <main className="it">
      <Cover trip={trip}>
        <div className="it-cover-top">
          <a className="it-round" href="#/" aria-label="Back to trips">‹</a>
        </div>
        <div className="it-cover-copy">
          <p className="kicker">{owner?.display_name?.split(' ')[0] || 'Someone'} invited you</p>
          <h1>{trip.title}</h1>
          <p className="it-cover-meta">{flag(trip.country)} {rangeLabel(trip.start_date, trip.end_date)}</p>
          <span className="it-faces">{going.slice(0, 5).map((p) => <Face key={p.user_id} p={p} size={30} />)}</span>
        </div>
        <Credit cover={trip.cover} />
      </Cover>
      <div className="it-body">
        <div className="it-route it-route--col">
          {trip.stops.map((s, i) => (
            <span key={i}><b>{s.city}</b> <small>{s.nights} night{s.nights === 1 ? '' : 's'}</small></span>
          ))}
        </div>
        {!trip.not_flying && <p className="it-muted">Flying into {trip.fly_in}, out of {trip.fly_out}.</p>}
        {!trip.not_flying && <HomeAirport value={home} onChange={setHome} label="Your home airport · optional" />}
        <p className="it-lock">🔒 Day plans{trip.expenses ? ' and expenses' : ''} unlock after you accept.</p>
        {err && <p className="mk-err">{err}</p>}
        {me ? (
          <div className="it-answer">
            <button type="button" className="btn-plain" disabled={busy} onClick={() => answer(false)}>Ignore</button>
            <button type="button" className="mk-go" disabled={busy} onClick={() => answer(true)}>Accept invite</button>
          </div>
        ) : null}
      </div>
    </main>
  )
}

function EntrySheet({ entry, days, cityOn, onClose, onSave, onDelete }) {
  const [e, setE] = useState({ ...entry, at: entry.at?.slice(0, 5) || '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (ev) => setE({ ...e, [k]: ev.target.value })
  async function run(fn) {
    setBusy(true)
    setErr('')
    try {
      await fn()
    } catch (x) {
      setErr(x.message)
      setBusy(false)
    }
  }
  return (
    <Sheet title={entry.id ? 'Edit plan' : 'Add to the day'} onClose={onClose} onSubmit={() => run(() => onSave(e))} submitting={busy} canSubmit={e.name.trim().length > 0} submitLabel={entry.id ? 'Save' : 'Add'}>
      <div className="it-kinds">
        {KINDS.map(([k, l, em]) => (
          <button key={k} type="button" className={e.kind === k ? 'on' : ''} onClick={() => setE({ ...e, kind: k })} aria-pressed={e.kind === k}>
            <span>{em}</span>
            {l}
          </button>
        ))}
      </div>
      <label className="mk-field">
        <span>Name</span>
        <input data-autofocus value={e.name} maxLength={80} onChange={set('name')} placeholder={e.kind === 'custom' ? 'Anything you like' : `${KIND[e.kind].label} plan`} />
      </label>
      <div className="it-two">
        <label className="mk-field">
          <span>Day</span>
          <select value={e.day} onChange={set('day')}>
            {days.map((d, i) => (
              <option key={d} value={d}>Day {i + 1} · {fmtDay(d)} · {cityOn[d]}</option>
            ))}
          </select>
        </label>
        <label className="mk-field">
          <span>Time</span>
          <input type="time" value={e.at} onChange={set('at')} />
        </label>
      </div>
      <label className="mk-field">
        <span>Place</span>
        <input value={e.place || ''} maxLength={120} onChange={set('place')} placeholder="Where" />
      </label>
      <label className="mk-field">
        <span>Note</span>
        <textarea value={e.note || ''} maxLength={500} rows={3} onChange={set('note')} placeholder="Tickets, what to order, who's booking" />
      </label>
      {err && <p className="mk-err">{err}</p>}
      {entry.id && (
        <button type="button" className="it-delete" disabled={busy} onClick={() => run(() => onDelete(entry))}>
          Delete this plan
        </button>
      )}
    </Sheet>
  )
}

function CoverSheet({ trip, onClose, onSaved }) {
  const places = [...new Set([...trip.stops.map((s) => s.city), countryName[trip.country]])]
  const [q, setQ] = useState(places[0])
  const [photos, setPhotos] = useState(null)
  const [pick, setPick] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    setPhotos(null)
    api.coverPhotos(q).then(setPhotos).catch(() => setPhotos([]))
  }, [q])
  async function save() {
    setBusy(true)
    const p = pick
    const cover = { url: p.url, thumb: p.thumb, color: p.color, photographer: p.photographer, photographer_url: p.photographer_url, pexels_url: p.pexels_url }
    try {
      await api.updateItinerary(trip.id, { cover })
      onSaved(cover)
    } catch {
      setBusy(false)
    }
  }
  return (
    <Sheet title="Cover photo" onClose={onClose} onSubmit={save} submitting={busy} canSubmit={!!pick}>
      <div className="mk-chips">
        {places.map((p) => (
          <button key={p} type="button" className={`mk-chip${p === q ? ' on' : ''}`} onClick={() => setQ(p)}>{p}</button>
        ))}
      </div>
      {photos === null ? (
        <p className="it-muted">Finding photos of {q}…</p>
      ) : photos.length ? (
        <div className="it-photos">
          {photos.map((p) => (
            <button key={p.id} type="button" className={pick?.id === p.id ? 'on' : ''} onClick={() => setPick(p)} style={{ background: p.color }}>
              <img src={p.thumb} alt={p.alt || ''} loading="lazy" />
            </button>
          ))}
        </div>
      ) : (
        <p className="it-muted">No photos found for {q}.</p>
      )}
      <p className="it-muted it-small">Photos from Pexels.</p>
    </Sheet>
  )
}

function MoreSheet({ trip, me, isOwner, onClose, onChanged }) {
  const [confirm, setConfirm] = useState(false)
  const [home, setHome] = useState(me?.home_airport || '')
  const [expenses, setExpenses] = useState(!!trip.expenses)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function run(fn) {
    setBusy(true)
    setErr('')
    try {
      await fn()
    } catch (e) {
      setErr(e.message)
      setBusy(false)
    }
  }
  const leave = () =>
    run(async () => {
      if (isOwner) await api.deleteItinerary(trip.id)
      else await api.leaveItinerary(trip.id)
      window.location.hash = '#/'
    })
  const save = () =>
    run(async () => {
      if (isOwner && expenses !== !!trip.expenses) await api.setTripExpenses(trip.id, expenses)
      await api.setHomeAirport(trip.id, home || null)
      await onChanged()
      onClose()
    })
  return (
    <Sheet title="Trip options" onClose={onClose} onSubmit={save} submitting={busy} submitLabel="Done">
      {!trip.not_flying && <HomeAirport value={home} onChange={setHome} label="Your home airport" />}
      {isOwner && (
        <label className="mk-toggle it-toggle">
          <span>
            <b>Track expenses</b>
            <small>Split costs with everyone on the trip.</small>
          </span>
          <input type="checkbox" checked={expenses} onChange={(e) => setExpenses(e.target.checked)} />
        </label>
      )}
      {err && <p className="mk-err" role="alert">{err}</p>}
      {!confirm ? (
        <button type="button" className="it-delete" onClick={() => setConfirm(true)}>{isOwner ? 'Delete this trip' : 'Leave this trip'}</button>
      ) : (
        <div className="it-confirm">
          <p>{isOwner ? `Delete the trip and every plan${trip.expenses ? ' and expense' : ''} in it for everyone? This can’t be undone.` : `Leave this trip? You’ll need a new invite to come back.${trip.expenses ? ' Expenses you’re part of stay, so everyone’s balance is still right.' : ''}`}</p>
          <div className="it-answer">
            <button type="button" className="btn-plain" onClick={() => setConfirm(false)}>Keep it</button>
            <button type="button" className="btn-danger" disabled={busy} onClick={leave}>{isOwner ? 'Delete' : 'Leave'}</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
