import { useEffect, useState } from 'react'
import { trips } from '../data/trips.js'
import { asset, isPast, tripStatus } from '../lib.js'
import { AvatarStack } from '../components/Avatar.jsx'
import { Chevron, Globe } from '../components/Icons.jsx'
import { useAuth } from '../auth.jsx'
import { AccountButton } from '../components/SignIn.jsx'
import { leaderboard, myTripRequests, requestsForMyTrips } from '../accounts/api.js'
import Login from './Login.jsx'
import RankTile from '../components/RankTile.jsx'
import TravelMap from '../components/TravelMap.jsx'
import BalanceCard from '../components/BalanceCard.jsx'

const HOUR = 3600000

function countdown(trip, now = Date.now()) {
  const [y, m, d] = trip.start.split('-').map(Number)
  const ms = Math.max(0, new Date(y, m - 1, d).getTime() - now)
  return { days: Math.floor(ms / (24 * HOUR)), hours: Math.floor((ms % (24 * HOUR)) / HOUR) }
}

export default function Home() {
  const auth = useAuth()
  const [board, setBoard] = useState(null)
  const [requested, setRequested] = useState({})
  const [inbox, setInbox] = useState([])
  useEffect(() => {
    if (auth.status !== 'ready') return
    leaderboard(100).then(setBoard).catch(() => setBoard([]))
    myTripRequests()
      .then((rows) => setRequested(Object.fromEntries(rows.map((r) => [r.trip_id, r.status]))))
      .catch(() => {})
    requestsForMyTrips().then(setInbox).catch(() => {})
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

        {inbox.length > 0 && (
          <a className="inbox-banner" href="#/profile">
            <b>{inbox.length === 1 ? `${inbox[0].display_name.split(' ')[0]} wants to join ${trips.find((t) => t.id === inbox[0].trip_id)?.title || 'a trip'}` : `${inbox.length} people want to join your trips`}</b>
            <span>Review ›</span>
          </a>
        )}
        <RankTile board={board} profile={p} href="#/leaderboard" />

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

        {ready && auth.user && <BalanceCard trips={mine} upcoming={upcoming} />}

        {auth.user && auth.profile && <TravelMap visited={p.countries || []} home={p.home_country} headClass="kicker kicker--muted" />}

        {others.length > 0 && (
          <>
            <p className="kicker kicker--muted">{next ? 'Other trips' : 'Your crew is heading to'}</p>
            <div className="others">
              {others.map((t) => (
                <a key={t.id} className="other" href={`#/${t.id}`}>
                  <img src={asset(t.image)} alt="" loading="lazy" />
                  <span>
                    <strong>{t.title}</strong>
                    <span>{ready ? (requested[t.id] === 'pending' ? 'Request sent' : 'Request access ›') : '…'}</span>
                  </span>
                </a>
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


function HeroTop() {
  return (
    <div className="hero2-top">
      <span className="hero2-brand">
        <img className="brand-lockup" src={asset('brand/lockup-on-dark.svg')} alt="TripPlanner" />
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

