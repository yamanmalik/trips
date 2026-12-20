import { useEffect, useState } from 'react'
import { trips } from '../data/trips.js'
import { asset, isPast, tripStatus } from '../lib.js'
import { AvatarStack } from '../components/Avatar.jsx'
import { Chevron, Globe } from '../components/Icons.jsx'
import { useAuth } from '../auth.jsx'
import { AccountButton } from '../components/SignIn.jsx'
import { leaderboard } from '../accounts/api.js'
import Login from './Login.jsx'

const HOUR = 3600000

function countdown(trip, now = Date.now()) {
  const [y, m, d] = trip.start.split('-').map(Number)
  const ms = Math.max(0, new Date(y, m - 1, d).getTime() - now)
  return { days: Math.floor(ms / (24 * HOUR)), hours: Math.floor((ms % (24 * HOUR)) / HOUR) }
}

export default function Home() {
  const auth = useAuth()
  const [board, setBoard] = useState(null)
  useEffect(() => {
    if (auth.status !== 'ready') return
    leaderboard(100).then(setBoard).catch(() => setBoard([]))
  }, [auth.status])

  if (auth.status === 'signedOut') return <Login />

  const sorted = [...trips].sort((a, b) => a.start.localeCompare(b.start))
  const ready = auth.status === 'ready'
  const mine = sorted.filter((t) => auth.canSee(t.id))
  const upcoming = mine.filter((t) => !isPast(t))
  const past = mine.filter((t) => isPast(t)).reverse()
  const others = sorted.filter((t) => !auth.canSee(t.id) && !isPast(t))
  const [next, ...later] = upcoming
  const p = auth.profile || {}
  const first = (p.display_name || auth.user?.user_metadata?.full_name || '').split(' ')[0]
  const me = board?.find((r) => r.is_me)

  return (
    <main className="home2">
      {next ? (
        <Hero trip={next} />
      ) : (
        <section className="hero2 hero2--empty">
          <img className="hero2-img" src={asset('img/zhangjiajie.jpg')} alt="" />
          <HeroTop />
          <div className="hero2-copy">
            <p className="kicker">{ready ? 'No trips yet' : 'Loading your trips'}</p>
            <h1 className="hero2-title">
              Your next adventure
              <br />
              lands here{first ? `, ${first}` : ''}.
            </h1>
            <p className="hero2-lede">When a friend adds you to a trip, it shows up on this page with a countdown.</p>
          </div>
        </section>
      )}

      <div className="home2-body">
        {auth.status === 'error' && <p className="notice">Couldn’t load your trips: {auth.error}</p>}

        <a className="stat-row" href="#/leaderboard">
          <Ring count={p.countries?.length || 0} />
          <span className="stat-main">
            <strong>
              {p.countries?.length || 0} countries{me ? ` · #${me.rank} on the board` : ''}
            </strong>
            <span>{me ? passNote(board, me) : board === null ? 'Loading the leaderboard…' : !p.onboarded_at ? 'Add your countries' : p.show_on_leaderboard === false ? 'You’re hidden from the leaderboard' : 'See the leaderboard'}</span>
          </span>
          <span className="stat-go">View</span>
        </a>

        {later.length > 0 && (
          <>
            <p className="kicker kicker--muted">Also coming up</p>
            {later.map((t) => (
              <a key={t.id} className="mini-trip" href={`#/${t.id}`}>
                <img src={asset(t.image)} alt="" loading="lazy" />
                <span className="mini-main">
                  <strong>{t.title}</strong>
                  <span>{t.dateLabel}</span>
                </span>
                <span className="mini-in">{tripStatus(t).label.replace(/^In /, '')}</span>
              </a>
            ))}
          </>
        )}

        <div className="soon-tile" aria-disabled="true">
          <span className="soon-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span className="mini-main">
            <strong>Create a trip</strong>
            <span>Plan it, invite friends, split costs</span>
          </span>
          <span className="soon-pill">Coming soon</span>
        </div>

        {others.length > 0 && (
          <>
            <p className="kicker kicker--muted">{next ? 'Other trips' : 'Your crew is heading to'}</p>
            <div className="others">
              {others.map((t) => (
                <div key={t.id} className="other" aria-disabled="true">
                  <img src={asset(t.image)} alt="" loading="lazy" />
                  <span>
                    <strong>{t.title}</strong>
                    <span>{ready ? 'You’re not part of this trip' : '…'}</span>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {past.length > 0 && (
          <>
            <p className="kicker kicker--muted">Past trips</p>
            {past.map((t) => (
              <a key={t.id} className="mini-trip" href={`#/${t.id}`}>
                <img src={asset(t.image)} alt="" loading="lazy" />
                <span className="mini-main">
                  <strong>{t.title}</strong>
                  <span>{t.dateLabel}</span>
                </span>
                <Chevron />
              </a>
            ))}
          </>
        )}

        {auth.admin && (
          <div className="group home-links">
            <a className="row" href="/travel">
              <span className="row-icon" aria-hidden="true">
                <Globe />
              </span>
              <span className="row-main">Places I've been</span>
              <Chevron />
            </a>
          </div>
        )}
      </div>
    </main>
  )
}

function passNote(board, me) {
  const ahead = board.filter((r) => r.countries > me.countries).at(-1)
  if (!ahead) return 'You’re top of the board'
  const gap = ahead.countries - me.countries + 1
  return `${gap} more to pass ${ahead.display_name.split(' ')[0]}`
}

function HeroTop() {
  return (
    <div className="hero2-top">
      <span className="hero2-brand">
        <span className="splash-mark" aria-hidden="true">T</span>TripPlanner
      </span>
      <AccountButton />
    </div>
  )
}

function Hero({ trip }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])
  const status = tripStatus(trip)
  const cd = countdown(trip, now)
  const live = status.tone === 'now'
  const extra = trip.cardStat ? [trip.cardStat.value, trip.cardStat.label] : [trip.participants?.length || 1, 'travelers']
  const tiles = live
    ? [['Now', 'happening'], [trip.length?.split(' ')[0] || '', 'days'], extra]
    : [[cd.days, 'days'], [cd.hours, 'hours'], extra]
  return (
    <section className="hero2">
      <img className="hero2-img" src={asset(trip.image)} alt="" />
      <HeroTop />
      <a className="hero2-copy" href={`#/${trip.id}`}>
        <p className="kicker">
          {live ? 'Happening now' : 'Next up'} · {trip.title} {trip.year}
        </p>
        <div className="cd">
          {tiles.map(([v, l]) => (
            <span key={l} className="cd-tile">
              <strong>{v}</strong>
              <span>{l}</span>
            </span>
          ))}
        </div>
        <span className="hero2-meta">
          <span>
            {trip.dateLabel} · {trip.subtitle?.split(' · ')[0]}
            {trip.subtitle?.includes(' · ') ? ` → ${trip.subtitle.split(' · ').at(-1)}` : ''}
          </span>
          <AvatarStack people={trip.participants} size="sm" />
        </span>
      </a>
    </section>
  )
}

function Ring({ count }) {
  const R = 21
  const C = 2 * Math.PI * R
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r={R} fill="none" stroke="#262b38" strokeWidth="6" />
      <circle cx="26" cy="26" r={R} fill="none" stroke="#e9b44c" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, Math.max(count ? 0.04 : 0, count / 195)))} transform="rotate(-90 26 26)" />
      <text x="26" y="31" textAnchor="middle" className="ring-num">
        {count}
      </text>
    </svg>
  )
}
