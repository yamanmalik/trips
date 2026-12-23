import { useEffect, useState } from 'react'
import { useAuth } from '../auth.jsx'
import { findTravelers } from '../itineraries/api.js'
import { profileUrl } from '../accounts/friends.js'
import { FriendPill, PersonLink } from '../components/Friends.jsx'

const KEY = 'friends:q' // so Back from someone's profile returns to your results

// #/friends: search by username, open their profile, or add them from the list.
export default function FindFriends() {
  const auth = useAuth()
  const me = auth.profile?.username
  const [q, setQ] = useState(() => sessionStorage.getItem(KEY) || '')
  const [hits, setHits] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const s = q.trim().replace(/^@/, '')

  useEffect(() => {
    sessionStorage.setItem(KEY, q)
    setError('')
    if (s.length < 2) return setHits(null)
    let live = true
    const t = setTimeout(() => {
      findTravelers(s)
        .then((r) => live && setHits(r))
        .catch((e) => live && setError(e.message))
    }, 200)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [s]) // eslint-disable-line react-hooks/exhaustive-deps

  const sent = auth.social.friends.filter((f) => f.relation === 'out')
  const setRelation = (u) => (relation) => setHits((xs) => xs?.map((x) => (x.username === u ? { ...x, relation } : x)))

  async function share() {
    const url = profileUrl(me)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setError(`Copy this link: ${url}`)
    }
  }

  return (
    <main className="prof-page">
      <a className="back-link" href="#/profile">
        ‹ Profile
      </a>
      <h1 className="prof-title">Find friends</h1>
      <label className="ff-search">
        <span aria-hidden="true">@</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="username"
          aria-label="Search by username"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          autoFocus={!q}
        />
      </label>
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      {hits?.length > 0 && (
        <>
          <div className="prof-list">
            {hits.map((p) => (
              <div key={p.username} className="fp-row">
                <PersonLink p={p} />
                <FriendPill p={p} relation={p.relation} onChange={setRelation(p.username)} />
              </div>
            ))}
          </div>
          <p className="prof-empty">Tap a person to see their profile before you add them.</p>
        </>
      )}
      {hits && !hits.length && (
        <div className="ff-none">
          <b>No one has that username</b>
          <p>Check the spelling, or send them your profile link so they can add you.</p>
        </div>
      )}
      {s.length < 2 && sent.length > 0 && (
        <>
          <p className="prof-sec">Requests you sent</p>
          <div className="prof-list">
            {sent.map((p) => (
              <div key={p.username} className="fp-row">
                <PersonLink p={p} sub={`@${p.username}`} />
                <FriendPill p={p} relation="out" onChange={() => {}} />
              </div>
            ))}
          </div>
        </>
      )}
      {me && (
        <div className="ff-me">
          <span>
            <small>Your username</small>
            <b>@{me}</b>
          </span>
          <button type="button" className="req-no fpill" onClick={share}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        </div>
      )}
    </main>
  )
}
