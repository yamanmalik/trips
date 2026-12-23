// Pieces shared by the profile, someone else's profile and Find friends.
import { useState } from 'react'
import { useAuth } from '../auth.jsx'
import { flag } from '../data/countries.js'
import { Face } from '../itineraries/Face.jsx'
import { firstName, nCountries, removeFriend, respondRequest, sendRequest } from '../accounts/friends.js'

const Svg = ({ size = 18, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)
export const AddPersonIcon = () => (
  <Svg>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" />
  </Svg>
)
export const CheckIcon = () => (
  <Svg size={16}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
)
export const LockIcon = () => (
  <Svg size={24}>
    <rect x="5" y="11" width="14" height="10" rx="2.5" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Svg>
)
const ClockIcon = () => (
  <Svg size={16}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
)

// Runs a friend action for one person and keeps the badge and lists in step.
// `onChange` gets the new relation ('none', 'out', 'in' or 'friend').
export function useFriendActions(p, onChange) {
  const auth = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = (fn) => async () => {
    setBusy(true)
    setError('')
    try {
      onChange(await fn())
      await auth.reloadSocial()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    error,
    add: run(() => sendRequest(p.username)),
    accept: run(() => respondRequest(p.username, true)),
    decline: run(() => respondRequest(p.username, false)),
    remove: run(() => removeFriend(p.username)),
  }
}

export function PersonLink({ p, sub }) {
  return (
    <a className="fp-link" href={`#/u/${encodeURIComponent(p.username)}`}>
      <Face p={p} size={40} />
      <span>
        <b>
          {p.display_name} {flag(p.home_country)}
        </b>
        <small>{sub ?? `@${p.username}${p.countries != null ? ` · ${nCountries(p.countries)}` : ''}`}</small>
      </span>
    </a>
  )
}

// The button under someone's name on their profile.
export function FriendButton({ p, relation, onChange }) {
  const { busy, error, add, accept, decline, remove } = useFriendActions(p, onChange)
  const [confirm, setConfirm] = useState(false)
  const first = firstName(p)
  return (
    <>
      {relation === 'none' && (
        <button type="button" className="fbtn fbtn--gold" disabled={busy} onClick={add}>
          <AddPersonIcon /> Send friend request
        </button>
      )}
      {relation === 'out' && (
        <button type="button" className="fbtn" disabled={busy} onClick={remove}>
          <ClockIcon /> Request sent · tap to cancel
        </button>
      )}
      {relation === 'friend' && (
        <button type="button" className="fbtn" disabled={busy} onClick={() => setConfirm(true)}>
          <span className="f-ok">
            <CheckIcon />
          </span>
          Friends
        </button>
      )}
      {relation === 'in' && (
        <div className="fask">
          <b>{first} wants to be friends</b>
          <div className="fpair">
            <button type="button" className="fbtn" disabled={busy} onClick={decline}>
              Decline
            </button>
            <button type="button" className="fbtn fbtn--gold" disabled={busy} onClick={accept}>
              Accept
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      {confirm && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="unf-title" onMouseDown={(e) => e.target === e.currentTarget && setConfirm(false)}>
          <div className="modal-card">
            <h2 id="unf-title">Remove {first} as a friend?</h2>
            <p>You’ll stop seeing each other’s friends-only flights. They won’t be told, and trips you share stay as they are.</p>
            <div className="modal-actions">
              <button type="button" className="btn-plain" onClick={() => setConfirm(false)}>
                Keep friend
              </button>
              <button
                type="button"
                className="btn-danger"
                disabled={busy}
                onClick={async () => {
                  await remove()
                  setConfirm(false)
                }}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// The small button at the end of a row in Find friends.
export function FriendPill({ p, relation, onChange }) {
  const { busy, error, add, remove } = useFriendActions(p, onChange)
  if (error) return <small className="fp-err">{error}</small>
  if (relation === 'none')
    return (
      <button type="button" className="req-yes fpill" disabled={busy} onClick={add} aria-label={`Send ${p.display_name} a friend request`}>
        Add
      </button>
    )
  if (relation === 'out')
    return (
      <button type="button" className="req-no fpill" disabled={busy} onClick={remove} aria-label={`Cancel your request to ${p.display_name}`}>
        Cancel request
      </button>
    )
  if (relation === 'in')
    return (
      <a className="req-yes fpill" href={`#/u/${encodeURIComponent(p.username)}`}>
        Respond
      </a>
    )
  return (
    <span className="fp-friend">
      <CheckIcon /> Friends
    </span>
  )
}

// One request on your own profile: accept or decline, then a short confirmation.
export function RequestCard({ p, onAnswered }) {
  const [relation, setRelation] = useState('in')
  const { busy, error, accept, decline } = useFriendActions(p, (r) => {
    setRelation(r)
    onAnswered(p, r)
  })
  return (
    <div className="freq">
      <PersonLink p={p} />
      {relation === 'friend' ? (
        <p className="f-ok freq-done">
          <CheckIcon /> You’re friends now
        </p>
      ) : (
        <div className="fpair">
          <button type="button" className="fbtn" disabled={busy} onClick={decline}>
            Decline
          </button>
          <button type="button" className="fbtn fbtn--gold" disabled={busy} onClick={accept}>
            Accept
          </button>
        </div>
      )}
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
