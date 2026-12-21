// Invite as a boarding pass (design 6A): seats for everyone on the trip, travel friends,
// search by username, "Waiting to board" with Nudge, and a text link for people not on TripPlanner.
import { useEffect, useState } from 'react'
import { flag } from '../data/countries.js'
import { Sheet } from '../expenses/ui.jsx'
import * as api from './api.js'
import { Face } from './Face.jsx'

const seat = (i) => `${Math.floor(i / 2) + 1}${'AB'[i % 2]}`

export default function InviteSheet({ trip, people, isOwner, onClose, onChanged }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  const [friends, setFriends] = useState([])
  const [picked, setPicked] = useState([]) // [{ username, display_name, home_country }]
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const onTrip = new Set(people.filter((p) => p.status !== 'ignored').map((p) => p.username?.toLowerCase()))
  const going = people.filter((p) => p.status === 'accepted')
  const waiting = people.filter((p) => p.status === 'invited')

  useEffect(() => {
    api.travelFriends().then(setFriends).catch(() => {})
  }, [])
  useEffect(() => {
    const s = q.trim().replace(/^@/, '')
    if (s.length < 2) return setHits([])
    const t = setTimeout(() => api.findTravelers(s).then(setHits).catch(() => setHits([])), 200)
    return () => clearTimeout(t)
  }, [q])

  const toggle = (p) =>
    setPicked((xs) => (xs.some((x) => x.username === p.username) ? xs.filter((x) => x.username !== p.username) : [...xs, p]))
  const isPicked = (p) => picked.some((x) => x.username === p.username)

  async function send() {
    setBusy(true)
    setMsg('')
    try {
      const n = await api.inviteToItinerary(trip.id, picked.map((p) => p.username))
      setMsg(`${n} boarding pass${n === 1 ? '' : 'es'} sent. They’ll see it on their profile.`)
      setPicked([])
      onChanged()
    } catch (e) {
      setMsg(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function nudge(p) {
    await api.inviteToItinerary(trip.id, [p.username])
    setMsg(`Nudged ${p.display_name.split(' ')[0]}.`)
  }
  async function remove(p) {
    await api.uninvite(trip.id, p.user_id)
    onChanged()
  }
  async function textLink() {
    setMsg('')
    try {
      const url = await api.inviteLink(trip.id)
      const text = `Join my trip “${trip.title}” on TripPlanner: ${url}`
      if (navigator.share) await navigator.share({ title: trip.title, text, url }).catch(() => {})
      else window.location.href = `sms:?&body=${encodeURIComponent(text)}`
    } catch (e) {
      setMsg(e.message)
    }
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(await api.inviteLink(trip.id))
      setMsg('Invite link copied.')
    } catch (e) {
      setMsg(e.message)
    }
  }

  const row = (p) => {
    const already = onTrip.has(p.username?.toLowerCase())
    return (
      <button key={p.username} type="button" className={`inv-row${isPicked(p) ? ' on' : ''}`} disabled={already} onClick={() => toggle(p)}>
        <Face p={p} size={36} />
        <span>
          <b>{p.display_name} {flag(p.home_country)}</b>
          <small>@{p.username}</small>
        </span>
        <i>{already ? 'On board' : isPicked(p) ? '✓' : '+'}</i>
      </button>
    )
  }
  const freeFriends = friends.filter((f) => !onTrip.has(f.username?.toLowerCase()))

  return (
    <Sheet title="Invite" onClose={onClose} onSubmit={send} submitting={busy} canSubmit={picked.length > 0} submitLabel="Send">
      <div className="inv-pass">
        <div className="inv-pass-head">
          <span className="kicker">Boarding pass</span>
          <b>{trip.title}</b>
          <small>
            {trip.not_flying ? trip.stops[0].city : `${trip.fly_in} → ${trip.fly_out}`} · {trip.stops.length} cit{trip.stops.length === 1 ? 'y' : 'ies'}
          </small>
        </div>
        <div className="inv-seats">
          {[...going, ...picked].map((p, i) => (
            <span key={p.username || p.user_id} className={`inv-seat${i >= going.length ? ' new' : ''}`}>
              <Face p={p} size={34} />
              <small>{seat(i)}</small>
            </span>
          ))}
          <span className="inv-seat inv-seat--empty">
            <span>+</span>
            <small>{seat(going.length + picked.length)}</small>
          </span>
        </div>
      </div>

      <input className="mk-search" placeholder="Search by name or @username" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
      {hits.length > 0 && <div className="inv-list">{hits.map(row)}</div>}
      {q.trim().length >= 2 && !hits.length && <p className="it-muted">No one on TripPlanner matches that yet. Text them a pass below.</p>}

      {!q && freeFriends.length > 0 && (
        <>
          <p className="kicker kicker--muted">Travel friends</p>
          <div className="inv-friends">
            {freeFriends.slice(0, 12).map((f) => (
              <button key={f.username} type="button" className={isPicked(f) ? 'on' : ''} onClick={() => toggle(f)}>
                <Face p={f} size={44} />
                <small>{f.display_name.split(' ')[0]}</small>
              </button>
            ))}
          </div>
        </>
      )}

      {picked.length > 0 && (
        <button type="button" className="mk-go inv-send" disabled={busy} onClick={send}>
          Send {picked.length} boarding pass{picked.length === 1 ? '' : 'es'}
        </button>
      )}
      {msg && <p className="inv-msg" role="status">{msg}</p>}

      {waiting.length > 0 && (
        <>
          <p className="kicker kicker--muted">Waiting to board</p>
          <div className="inv-list">
            {waiting.map((p) => (
              <div key={p.user_id} className="inv-row inv-row--wait">
                <Face p={p} size={36} />
                <span>
                  <b>{p.display_name}</b>
                  <small>Invited · hasn’t answered</small>
                </span>
                <button type="button" className="inv-nudge" onClick={() => nudge(p)}>Nudge</button>
                {isOwner && <button type="button" className="inv-x" onClick={() => remove(p)} aria-label={`Cancel ${p.display_name}'s invite`}>✕</button>}
              </div>
            ))}
          </div>
        </>
      )}

      <div className="inv-text">
        <span>
          <b>Not on TripPlanner yet?</b>
          <small>Send a link. They join the trip after they sign up.</small>
        </span>
        <button type="button" className="mk-chip" onClick={textLink}>Text a pass</button>
        <button type="button" className="mk-chip" onClick={copyLink}>Copy link</button>
      </div>
    </Sheet>
  )
}
