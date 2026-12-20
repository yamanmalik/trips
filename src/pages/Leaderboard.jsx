import { useEffect, useState } from 'react'
import { leaderboard } from '../accounts/api.js'
import { flag } from '../data/countries.js'
import { useAuth } from '../auth.jsx'

// Public leaderboard: everyone who opted in, ranked by countries visited.
export default function Leaderboard() {
  const auth = useAuth()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    leaderboard(100).then(setRows).catch((e) => setError(e.message))
  }, [auth.user?.id])
  return (
    <main className="lb">
      <a className="back-link" href="#/">
        ‹ Trips
      </a>
      <p className="kicker">Most travelled</p>
      <h1 className="lb-title">
        Who’s been
        <br />
        the furthest?
      </h1>
      {error && <p className="notice">Couldn’t load the leaderboard: {error}</p>}
      {!rows && !error && <p className="lb-empty">Loading…</p>}
      {rows && !rows.length && <p className="lb-empty">No one is on the board yet. Sign up and add your countries to be first.</p>}
      <ol className="lb-list">
        {rows?.map((r, i) => {
          const tier = r.rank <= 3 ? ` lb-card--${r.rank}` : ''
          const codes = r.codes || []
          const shown = codes.slice(0, 10)
          return (
            <li key={`${r.display_name}-${i}`} className={`lb-card${tier}${r.is_me ? ' lb-card--me' : ''}`} style={{ '--i': i }}>
              <div className="lb-head">
                <span className="lb-rank" aria-label={`Rank ${r.rank}`}>
                  {r.rank}
                </span>
                <span className="lb-name">
                  {r.display_name} <span className="lb-home">{flag(r.home_country)}</span>
                  {r.is_me && <span className="lb-you">You</span>}
                </span>
                <span className="lb-count">
                  <strong>{r.countries}</strong>
                  <span>countries</span>
                </span>
              </div>
              <div className="lb-flags" aria-hidden="true">
                {shown.map((c) => (
                  <span key={c}>{flag(c)}</span>
                ))}
                {codes.length > shown.length && <span className="lb-more">+{codes.length - shown.length}</span>}
              </div>
            </li>
          )
        })}
      </ol>
      <div className="lb-actions">
        {auth.user ? (
          <a className="login-cta" href="#/countries">
            Edit my countries
          </a>
        ) : (
          <a className="login-cta" href="#/">
            Join the leaderboard
          </a>
        )}
        <p className="onb-note">Each traveler adds their own countries. Only people who opt in are shown, and never their email.</p>
      </div>
    </main>
  )
}
