import { useState } from 'react'
import { trips } from '../data/trips.js'
import { asset, isPast, tripStatus } from '../lib.js'
import { AvatarStack } from '../components/Avatar.jsx'
import Ticket from '../components/Ticket.jsx'
import { Chevron, Globe } from '../components/Icons.jsx'
import { useAuth } from '../auth.jsx'
import { AccountButton } from '../components/SignIn.jsx'
import Splash from './Splash.jsx'

export default function Home() {
  const [tab, setTab] = useState('upcoming')
  const sorted = [...trips].sort((a, b) => a.start.localeCompare(b.start))
  const upcoming = sorted.filter((t) => !isPast(t))
  const past = sorted.filter((t) => isPast(t)).reverse()
  const list = tab === 'upcoming' ? upcoming : past
  const auth = useAuth()
  const name = auth.user?.user_metadata?.full_name || auth.user?.user_metadata?.name
  const noneMatched = auth.status === 'ready' && !trips.some((t) => auth.canSee(t.id))
  if (auth.status === 'signedOut') return <Splash />

  return (
    <main className="home">
      <header className="home-head">
        <div className="home-top">
          <p className="mono-label">Departures</p>
          <AccountButton />
        </div>
        <h1>{tab === 'upcoming' ? 'Upcoming trips' : 'Past trips'}</h1>
        <div className="seg" role="tablist" aria-label="Show trips">
          <button type="button" role="tab" aria-selected={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
            Upcoming · {upcoming.length}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'past'} onClick={() => setTab('past')}>
            Past{past.length ? ` · ${past.length}` : ''}
          </button>
        </div>
      </header>

      {noneMatched && (
        <p className="notice">
          {name ? `We couldn’t find ${name} on any trip yet.` : 'We couldn’t match you to a trip yet.'} If you’re going on
          one, ask Yaman to add you.
        </p>
      )}
      {auth.status === 'error' && <p className="notice">Couldn’t load your trips: {auth.error}</p>}

      {list.length ? (
        <section className="cards">
          {list.map((t, i) => (
            <TripCard key={t.id} trip={t} index={i} access={auth.status === 'loading' ? 'loading' : auth.canSee(t.id) ? 'open' : auth.status === 'signedOut' ? 'signin' : 'denied'} />
          ))}
        </section>
      ) : (
        <p className="empty">No past trips yet. They'll show up here once a trip ends.</p>
      )}

      <div className="group home-links">
        <a className="row" href="/travel">
          <span className="row-icon" aria-hidden="true">
            <Globe />
          </span>
          <span className="row-main">Places I've been</span>
          <span className="row-value">12</span>
          <Chevron />
        </a>
      </div>
    </main>
  )
}

function TripCard({ trip, index, access }) {
  const status = tripStatus(trip)
  const locked = access === 'signin' || access === 'denied'
  const inner = (
    <>
      <div className="card-photo">
        <img src={asset(trip.image)} alt="" loading={index === 0 ? 'eager' : 'lazy'} />
        {!locked && <span className="glass-pill">{status.label}</span>}
        <span className="card-people">
          <AvatarStack people={trip.participants} glass />
        </span>
        {locked && (
          <span className="card-lock">
            <span aria-hidden="true">🔒</span> {access === 'signin' ? 'Sign in to open' : 'You’re not part of this trip'}
          </span>
        )}
      </div>
      <Ticket trip={trip} title={trip.title} stat={trip.cardStat} />
    </>
  )
  if (locked)
    return (
      <div className="card card--locked" style={{ '--i': index }} aria-disabled="true">
        {inner}
      </div>
    )
  return (
    <a href={`#/${trip.id}`} className="card" style={{ '--i': index }}>
      {inner}
    </a>
  )
}
