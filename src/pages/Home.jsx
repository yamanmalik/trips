import { useState } from 'react'
import { trips } from '../data/trips.js'
import { asset, isPast, tripStatus } from '../lib.js'
import { AvatarStack } from '../components/Avatar.jsx'
import Ticket from '../components/Ticket.jsx'
import { Chevron, Globe } from '../components/Icons.jsx'

export default function Home() {
  const [tab, setTab] = useState('upcoming')
  const sorted = [...trips].sort((a, b) => a.start.localeCompare(b.start))
  const upcoming = sorted.filter((t) => !isPast(t))
  const past = sorted.filter((t) => isPast(t)).reverse()
  const list = tab === 'upcoming' ? upcoming : past

  return (
    <main className="home">
      <header className="home-head">
        <p className="mono-label">Departures</p>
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

      {list.length ? (
        <section className="cards">
          {list.map((t, i) => (
            <TripCard key={t.id} trip={t} index={i} />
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

function TripCard({ trip, index }) {
  const status = tripStatus(trip)
  return (
    <a href={`#/${trip.id}`} className="card" style={{ '--i': index }}>
      <div className="card-photo">
        <img src={asset(trip.image)} alt="" loading={index === 0 ? 'eager' : 'lazy'} />
        <span className="glass-pill">{status.label}</span>
        <span className="card-people">
          <AvatarStack people={trip.participants} glass />
        </span>
      </div>
      <Ticket trip={trip} title={trip.title} stat={trip.cardStat} />
    </a>
  )
}
