import { useEffect, useState } from 'react'
import { useAuth } from '../auth.jsx'
import { SignInCard } from '../components/SignIn.jsx'
import CreatedBy, { useCreators } from '../components/Creator.jsx'
import { myTripRequests, requestTripAccess } from '../accounts/api.js'
import { asset } from '../lib.js'

export default function Locked({ trip }) {
  const { status, error, refresh } = useAuth()
  const creator = useCreators()[trip.id]
  const who = (creator?.display_name || 'the creator').split(' ')[0]
  const [req, setReq] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (status !== 'ready') return
    myTripRequests()
      .then((rows) => setReq(rows.find((r) => r.trip_id === trip.id)?.status || null))
      .catch(() => setReq(null))
  }, [status, trip.id])
  async function ask() {
    setBusy(true)
    setErr('')
    try {
      const s = await requestTripAccess(trip.id)
      if (s === 'member') return refresh()
      setReq(s)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="locked">
      <a className="back-link" href="#/">
        ‹ All trips
      </a>
      <img className="locked-photo" src={asset(trip.image)} alt="" />
      <h1>
        {trip.title} {trip.year}
      </h1>
      <CreatedBy tripId={trip.id} />
      {status === 'signedOut' ? (
        <SignInCard title="Sign in to ask to join this trip" />
      ) : status === 'error' ? (
        <>
          <p>Couldn’t check your trips: {error}</p>
          <button type="button" className="xp-btn" onClick={refresh}>
            Try again
          </button>
        </>
      ) : req === 'pending' ? (
        <p className="locked-note">Request sent. {who} will see it on their profile and can let you in.</p>
      ) : req === 'declined' ? (
        <p className="locked-note">{who} didn’t accept your request this time. You can ask again tomorrow.</p>
      ) : (
        <>
          <p className="locked-note">You’re not part of this trip yet. Ask {who} to let you see the itinerary.</p>
          <button type="button" className="login-cta" onClick={ask} disabled={busy || req === undefined}>
            {busy ? 'Sending…' : 'Request access'}
          </button>
        </>
      )}
      {err && (
        <p className="login-error" role="alert">
          {err}
        </p>
      )}
    </main>
  )
}
