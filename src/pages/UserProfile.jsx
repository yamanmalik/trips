import { useEffect, useState } from 'react'
import { publicProfile } from '../accounts/api.js'
import { firstName, nCountries } from '../accounts/friends.js'
import { avatarColor } from '../components/Avatar.jsx'
import { FriendButton } from '../components/Friends.jsx'
import TravelMap from '../components/TravelMap.jsx'
import { flag } from '../data/countries.js'
import { asset } from '../lib.js'

// Someone else's profile: #/u/<username>. Their map, their flights (friends only
// unless they chose otherwise) and the friend request button.
export default function UserProfile({ username }) {
  const [p, setP] = useState(undefined)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setP(undefined)
    setError('')
    publicProfile(username)
      .then((r) => live && setP(r))
      .catch((e) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [username])
  // The request changed how we stand: ask again what we may see.
  const onRelation = (relation) => {
    setP((x) => ({ ...x, relation }))
    publicProfile(username).then((r) => r && setP(r)).catch(() => {})
  }
  if (p?.is_me) {
    window.location.replace('#/profile')
    return null
  }
  const name = p?.display_name || p?.username || ''
  return (
    <main className="prof">
      <div className="prof-cover">
        <img src={asset('img/zhangjiajie.jpg')} alt="" />
        <div className="prof-top">
          <a className="prof-icon" href="#/" aria-label="Back" onClick={(e) => (history.length > 1 ? (e.preventDefault(), history.back()) : null)}>
            ‹
          </a>
        </div>
      </div>
      <div className="prof-body">
        {error ? (
          <p className="notice">Couldn’t load this profile: {error}</p>
        ) : p === undefined ? (
          <p className="prof-empty">Loading…</p>
        ) : !p ? (
          <p className="prof-empty">No one has the username @{username}.</p>
        ) : (
          <>
            <div className="prof-head">
              <span className="prof-ring" style={{ '--pct': `${Math.min(100, ((p.countries || 0) / 195) * 100)}%` }}>
                <span className="prof-av" style={{ background: avatarColor(p.username) }}>
                  {name
                    .split(' ')
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </span>
              </span>
              <div className="prof-who">
                <h1>
                  {name} <span className="prof-flag">{flag(p.home_country)}</span>
                </h1>
                <p>
                  @{p.username}
                  {p.countries != null ? ` · ${nCountries(p.countries)}` : ''}
                </p>
              </div>
            </div>
            <FriendButton p={p} relation={p.relation} onChange={onRelation} />
            <TravelMap
              visited={p.codes || []}
              home={p.home_country}
              person={{ username: p.username, first: firstName(p), countriesPrivate: p.countries == null, flights: p.flights }}
            />
          </>
        )}
      </div>
    </main>
  )
}
