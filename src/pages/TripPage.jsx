import { asset, money, tripStatus, useReveal } from '../lib.js'
import MapsButton from '../components/MapsButton.jsx'
import DayCarousel from '../components/DayCarousel.jsx'
import TripMap from '../components/TripMap.jsx'
import Flag from '../components/Flag.jsx'

export default function TripPage({ trip }) {
  const ref = useReveal()
  const status = tripStatus(trip)
  return (
    <main className="trip" ref={ref} style={{ '--accent': trip.accent }}>
      <header className="hero">
        <img className="hero-img" src={asset(trip.image)} alt="" />
        <div className="hero-shade" />
        <a className="back" href="#/">← All trips</a>
        {trip.participants && (
          <aside className="people">
            <p className="people-title">Trip Participants</p>
            <ul>
              {trip.participants.map((p) => (
                <li key={p.name}>
                  <Flag code={p.country} />
                  <span className="people-name">{p.name}</span>
                  <span className="people-sep" aria-hidden="true">·</span>
                  <span className="people-city">{p.city}</span>
                </li>
              ))}
            </ul>
          </aside>
        )}
        <div className="hero-body">
          <span className={`pill pill--${status.tone}`}>{status.label}</span>
          <h1>
            {trip.title} <em>{trip.year}</em>
          </h1>
          <p className="hero-date">{trip.dateLabel}</p>
        </div>
      </header>

      <div className="wrap">
        <section className="intro reveal">
          <p className="lede">{trip.summary}</p>
          <MapsButton url={trip.mapsUrl} label="Open Google Maps list" />
        </section>

        {trip.stops && trip.stops.length > 2 && <RouteStrip stops={trip.stops} />}
        {trip.days && <DayCarousel days={trip.days} fallbackImage={trip.image} />}
        {trip.dining && <Dining dining={trip.dining} />}
        {trip.costs && <Costs trip={trip} />}
        {trip.flights && <Flights flights={trip.flights} />}
        {trip.stops?.map((s, i) => <Stop key={s.city} stop={s} index={i} />)}
        {trip.tips && <Tips tips={trip.tips} />}
        {trip.photos && <Photos photos={trip.photos} />}
        {trip.ideas && <Ideas ideas={trip.ideas} />}
        {trip.maps && (
          <section className="block">
            <h2 className="block-title reveal">{trip.maps.length > 1 ? 'Maps' : 'Map'}</h2>
            <div className="tmaps">
              {trip.maps.map((m) => (
                <TripMap key={m.title} map={m} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}

function RouteStrip({ stops }) {
  return (
    <nav className="route reveal" aria-label="Route">
      {stops.map((s, i) => (
        <a key={s.city} href={`#stop-${i}`} onClick={(e) => jump(e, `stop-${i}`)} className="route-stop">
          <span className="route-dot" />
          <span className="route-city">{s.city}</span>
          <span className="route-dates">{s.dates}</span>
        </a>
      ))}
    </nav>
  )
}

// Hash routing owns location.hash, so in-page jumps scroll instead.
function jump(e, id) {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function Costs({ trip }) {
  const hotelTotal = trip.stops.reduce((sum, s) => sum + s.hotel.price, 0)
  return (
    <section className="block reveal">
      <h2 className="block-title">Expected costs</h2>
      <div className="costs">
        <div className="cost-big">
          <span className="cost-num">~{money(trip.costs.totalPerPerson)}</span>
          <span className="cost-cap">per person</span>
        </div>
        <div className="cost-lines">
          {trip.costs.perPerson.map((c) => (
            <div className="cost-line" key={c.label}>
              <span>{c.label}</span>
              <span>~{money(c.amount)}</span>
            </div>
          ))}
          <div className="cost-line cost-line--muted">
            <span>All hotels, whole group</span>
            <span>{money(hotelTotal)}</span>
          </div>
        </div>
      </div>
      <p className="note">{trip.costs.note}</p>
    </section>
  )
}

function Flights({ flights }) {
  return (
    <section className="block reveal">
      <h2 className="block-title">Flights</h2>
      <div className="flights">
        {flights.map((f) => (
          <div className="flight" key={f.label}>
            <span className="flight-label">{f.label}</span>
            <strong>{f.detail}</strong>
            <span className="muted">{f.when}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function Stop({ stop, index }) {
  return (
    <section className={`stop reveal ${index % 2 ? 'stop--flip' : ''}`} id={`stop-${index}`}>
      <div className="stop-media">
        <img src={asset(stop.image)} alt={stop.city} loading="lazy" />
        <span className="stop-num">{String(index + 1).padStart(2, '0')}</span>
      </div>
      <div className="stop-body">
        <p className="eyebrow">
          {stop.dates}
          {stop.nights ? ` · ${stop.nights} nights` : ''}
        </p>
        <h2>{stop.city}</h2>
        <p className="muted arrive">{stop.arrive}</p>

        {stop.hotel && (
          <div className="hotel">
            <div>
              <span className="tag">Hotel · whole stay · not booked</span>
              <strong>{stop.hotel.name}</strong>
            </div>
            <span className="hotel-price">{money(stop.hotel.price)}</span>
          </div>
        )}

        <h3>Plan</h3>
        <ul className="list">
          {stop.plan.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>

        <h3>Eat</h3>
        <div className="food">
          {stop.food.halal.map((f) => (
            <div className="food-item" key={f.name}>
              <span className="tag tag--halal">Halal</span>
              <strong>{f.name}</strong>
              <span className="muted">{f.note}</span>
            </div>
          ))}
          {stop.food.other.map((f) => (
            <div className="food-item" key={f.name}>
              <span className="tag">Local pick</span>
              <strong>{f.name}</strong>
              <span className="muted">{f.note}</span>
            </div>
          ))}
        </div>

        <MapsButton url={stop.mapsUrl} label={`${stop.city} saved list`} small />
      </div>
    </section>
  )
}

function Tips({ tips }) {
  return (
    <section className="block reveal">
      <h2 className="block-title">Before you go</h2>
      <div className="tips">
        {tips.map((t) => (
          <div className="tip" key={t.title}>
            <strong>{t.title}</strong>
            <p>{t.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Ideas({ ideas }) {
  return (
    <section className="block reveal">
      <h2 className="block-title">Ideas</h2>
      <ul className="list list--ideas">
        {ideas.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <p className="note">Details to come.</p>
    </section>
  )
}

function Photos({ photos }) {
  return (
    <section className="photos reveal">
      {photos.map((p) => (
        <figure key={p.src} className="photo">
          <img src={asset(p.src)} alt={p.caption} loading="lazy" />
          <figcaption>{p.caption}</figcaption>
        </figure>
      ))}
    </section>
  )
}

function Days({ days }) {
  return (
    <section className="block reveal">
      <h2 className="block-title">The plan</h2>
      <ol className="days">
        {days.map((d, i) => (
          <li className="day" key={d.title}>
            <span className="day-num">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <p className="eyebrow">{d.when}</p>
              <h3 className="day-title">{d.title}</h3>
              <ul className="list">
                {d.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Dining({ dining }) {
  return (
    <section className="block reveal">
      <h2 className="block-title">{dining.title}</h2>
      <div className="dining">
        {dining.items.map((f) => (
          <div className="food-item" key={f.name}>
            <span className="tag tag--halal">Halal</span>
            <strong>{f.name}</strong>
            <span className="muted">{f.note}</span>
          </div>
        ))}
      </div>
      {dining.note && <p className="note">{dining.note}</p>}
    </section>
  )
}
