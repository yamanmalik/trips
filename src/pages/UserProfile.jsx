import { useEffect, useState } from 'react'
import { publicProfile } from '../accounts/api.js'
import { avatarColor } from '../components/Avatar.jsx'
import { countries, flag } from '../data/countries.js'
import { asset } from '../lib.js'

// Someone else's profile: #/u/<username>
export default function UserProfile({ username }) {
  const [p, setP] = useState(undefined)
  useEffect(() => {
    publicProfile(username).then(setP).catch(() => setP(null))
  }, [username])
  if (p?.is_me) {
    window.location.replace('#/profile')
    return null
  }
  const codes = p?.codes || []
  const conts = new Set(countries.filter(([c]) => codes.includes(c)).map((c) => c[2]).filter((c) => c !== 'Antarctica')).size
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
        {p === undefined ? (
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
                  {p.countries != null ? ` · ${p.countries} countries · ${conts} continents` : ''}
                </p>
              </div>
            </div>
            {codes.length > 0 && (
              <>
                <p className="prof-sec">Been to</p>
                <div className="prof-flagwall">
                  {codes.map((c) => (
                    <span key={c}>{flag(c)}</span>
                  ))}
                </div>
              </>
            )}
            {p.countries == null && <p className="prof-empty">{name.split(' ')[0]} keeps their countries private.</p>}
          </>
        )}
      </div>
    </main>
  )
}
