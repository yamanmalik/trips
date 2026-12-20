import { useEffect, useState } from 'react'
import { leaderboard } from '../accounts/api.js'
import { flag } from '../data/countries.js'
import { useAuth } from '../auth.jsx'
import RankTile from '../components/RankTile.jsx'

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
      <p className="kicker">Travel leaderboard</p>
      <h1 className="lb-title">
        Who’s been
        <br />
        the furthest?
      </h1>
      {error && <p className="notice">Couldn’t load the leaderboard: {error}</p>}
      {!rows && !error && <p className="lb-empty">Loading…</p>}
      {rows && !rows.length && <p className="lb-empty">No one is on the board yet. Sign up and add your countries to be first.</p>}
      {auth.user && rows && <RankTile board={rows} profile={auth.profile} href={auth.profile?.onboarded_at ? undefined : '#/countries'} />}
      <ol className="lb-list">
        {rows?.map((r, i) => {
          const tier = r.rank <= 3 ? ` lb-row--${r.rank}` : ''
          const codes = r.codes || []
          const shown = codes.slice(0, 7)
          return (
            <li key={`${r.display_name}-${i}`} className={`lb-row${tier}${r.is_me ? ' lb-row--me' : ''}`} style={{ '--i': i }}>
              <a className="lb-link" href={r.is_me ? '#/profile' : r.username ? `#/u/${encodeURIComponent(r.username)}` : undefined} aria-label={`${r.display_name}'s profile`}>
              <span className="lb-num" aria-label={`Rank ${r.rank}`}>
                {r.rank}
              </span>
              <span className="lb-main">
                <span className="lb-name">
                  {r.display_name} <span className="lb-home">{flag(r.home_country)}</span>
                  {r.is_me && <span className="lb-you">You</span>}
                </span>
                <span className="lb-flags" aria-hidden="true">
                  {shown.map((c) => (
                    <span key={c}>{flag(c)}</span>
                  ))}
                  {codes.length > shown.length && <span className="lb-more">+{codes.length - shown.length}</span>}
                </span>
              </span>
              <span className="lb-count">
                <strong>{r.countries}</strong>
                <span>countries</span>
              </span>
              </a>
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
