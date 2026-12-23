import { Fragment, useState } from 'react'
import { asset, money, peopleFor, splitWhen, tripStatus } from '../lib.js'
import { Avatar, AvatarStack } from '../components/Avatar.jsx'
import { useTripUsernames, ProfileLink } from '../components/ProfileLink.jsx'
import Ticket from '../components/Ticket.jsx'
import MapsButton from '../components/MapsButton.jsx'
import TripMap from '../components/TripMap.jsx'
import Flag from '../components/Flag.jsx'
import { Chevron } from '../components/Icons.jsx'
import CostProjection from '../components/CostProjection.jsx'
import DayTrip from '../components/DayTrip.jsx'
import CreatedBy from '../components/Creator.jsx'

export default function TripPage({ trip }) {
  const status = tripStatus(trip)
  const handles = useTripUsernames(trip.id)
  return (
    <main className="trip">
      <header className="hero">
        <img className="hero-img" src={asset(trip.image)} alt="" />
        <a className="glass-btn hero-back" href="#/" aria-label="All trips">
          <svg width="11" height="19" viewBox="0 0 10 17" fill="none" aria-hidden="true">
            <path d="M8.5 1.5 1.5 8.5 8.5 15.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
        <ShareButton title={`${trip.title} ${trip.year}`} />
        <span className="hero-people">
          <AvatarStack people={trip.participants} size="lg" glass />
        </span>
      </header>

      <div className="sheet">
        <div className="trip-grid">
          <aside className="trip-side">
            <p className="countdown">{status.label}</p>
            <h1>
              {trip.title} {trip.year}
            </h1>
            <Ticket trip={trip} />
            <CreatedBy tripId={trip.id} />
            <p className="lede">{trip.summary}</p>
            <MapsButton url={trip.mapsUrl} label="Open Google Maps list" />

            {trip.participants && (
              <Group label="Who's going">
                {trip.participants.map((p) => (
                  <ProfileLink className="row" key={p.id} username={handles[p.id]}>
                    <Avatar person={p} size="lg" />
                    <span className="row-main">
                      {p.name} <Flag code={p.country} />
                    </span>
                    <span className="chip">{p.from}</span>
                  </ProfileLink>
                ))}
              </Group>
            )}

            {trip.participants && (
              <section className="group-wrap">
                <h2 className="group-label">Shared costs</h2>
                <div className="group xp-entry">
                  <a className="row" href={`#/${trip.id}/expenses`}>
                    <span className="row-icon" style={{ background: '#1d8a4a' }} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                      </svg>
                    </span>
                    <span className="row-main">Trip expenses</span>
                    <span className="row-value">Split costs</span>
                    <Chevron />
                  </a>
                </div>
              </section>
            )}

          </aside>

          <div className="trip-main">
            <h2 className="section-title">Itinerary</h2>
            {trip.stops ? <StopsTimeline trip={trip} /> : trip.days ? <DaysTimeline trip={trip} /> : null}

            {trip.dining && (
              <Group label={trip.dining.title} note={trip.dining.note}>
                {trip.dining.items.map((f) => (
                  <div className="row row--tall" key={f.name}>
                    <span className="row-main">
                      <strong>{f.name}</strong>
                      <span className="row-sub">{f.note}</span>
                    </span>
                    <span className="tag-halal">Halal</span>
                  </div>
                ))}
              </Group>
            )}

            {trip.food && (
              <Group label={trip.food.title} note={trip.food.note}>
                {trip.food.items.map((f) => (
                  <div className="row row--tall" key={f.name}>
                    <span className="row-main">
                      <strong>{f.name}</strong>
                      <span className="row-sub">{f.note}</span>
                    </span>
                    {f.halal ? <span className="tag-halal">Halal</span> : f.halal === false ? <span className="chip">Ask</span> : null}
                  </div>
                ))}
              </Group>
            )}

            {trip.tips && <Tips tips={trip.tips} />}

            {trip.maps && (
              <section>
                <h2 className="section-title">{trip.maps.length > 1 ? 'Maps' : 'Map'}</h2>
                <div className="tmaps">
                  {trip.maps.map((m) => (
                    <TripMap key={m.title} map={m} />
                  ))}
                </div>
              </section>
            )}

            <CostProjection trip={trip} />
          </div>
        </div>
      </div>
    </main>
  )
}

function ShareButton({ title }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title, url })
      else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
      }
    } catch {
      /* closed the share sheet */
    }
  }
  return (
    <button type="button" className="glass-btn hero-share" onClick={share} aria-label="Share this trip">
      {copied ? (
        <span className="copied">Link copied</span>
      ) : (
        <svg width="18" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
      )}
    </button>
  )
}

function Group({ label, note, children }) {
  return (
    <section className="group-wrap">
      <h2 className="group-label">{label}</h2>
      <div className="group">{children}</div>
      {note && <p className="group-note">{note}</p>}
    </section>
  )
}

const TIP_COLORS = ['#248a3d', '#0062cc', '#c93400', '#5856d6', '#8e4ec6']

function Tips({ tips }) {
  return (
    <Group label="Before you go">
      {tips.map((t, i) => (
        <details className="row-details" key={t.title}>
          <summary className="row">
            <span className="row-icon" style={{ background: TIP_COLORS[i % TIP_COLORS.length] }} aria-hidden="true">
              {t.title[0]}
            </span>
            <span className="row-main">{t.title}</span>
            <Chevron />
          </summary>
          <p className="row-body">{t.body}</p>
        </details>
      ))}
    </Group>
  )
}

function Edge({ item, end }) {
  return (
    <li className={`tl-item tl-edge ${end ? 'tl-edge--end' : ''}`}>
      <div className="tl-rail">
        <span className={end ? 'tl-dot' : 'tl-ring'} />
        {!end && <span className="tl-line" />}
      </div>
      <div className="tl-edge-body">
        <p className="tl-sub">{item.when}</p>
        <p className="tl-strong">{item.title}</p>
      </div>
    </li>
  )
}

function StopsTimeline({ trip }) {
  return (
    <ol className="tl">
      {trip.departLeg && <Edge item={trip.departLeg} />}
      {trip.stops.map((s, i) => (
        <Fragment key={s.city}>
        <li className="tl-item" id={`stop-${i}`}>
          <div className="tl-rail">
            <span className="tl-code">{s.code}</span>
            <span className="tl-line" />
          </div>
          <details className="tl-card">
            <summary className="tl-head">
              <img src={asset(s.image)} alt="" loading="lazy" />
              <span className="tl-text">
                <strong>{s.city}</strong>
                <span className="tl-sub">
                  {s.dates} · {s.nights} nights
                </span>
                {s.hotel && <span className="tl-hotel">{s.hotel.name}</span>}
              </span>
              <Chevron />
            </summary>
            <div className="tl-more">
              {s.arrive && <p className="tl-sub">{s.arrive}</p>}
              {s.hotel && (
                <p className="tl-price">
                  Hotel, whole stay, not booked: <strong>{money(s.hotel.price)}</strong>
                </p>
              )}
              <h3 className="mini-label">Plan</h3>
              <ul className="bullets">
                {s.plan.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <h3 className="mini-label">Eat</h3>
              <ul className="eats">
                {[...s.food.halal.map((f) => ({ ...f, halal: true })), ...s.food.other].map((f) => (
                  <li key={f.name}>
                    <span>
                      <strong>{f.name}</strong>
                      <span className="tl-sub">{f.note}</span>
                    </span>
                    {f.halal && <span className="tag-halal">Halal</span>}
                  </li>
                ))}
              </ul>
              <MapsButton url={s.mapsUrl} label={`${s.city} saved list`} small />
            </div>
          </details>
        </li>
        {(s.dayTrips || []).map((t) => {
          const w = splitWhen(t.when)
          return (
            <li className="tl-item" key={t.title}>
              <div className="tl-rail">
                <span className="tl-date">
                  <span className="tl-dow">{w.dow}</span>
                  <span className="tl-day">{w.day}</span>
                </span>
                <span className="tl-line" />
              </div>
              <div className="tl-trip">
                <DayTrip trip={t} when={t.when} />
              </div>
            </li>
          )
        })}
        </Fragment>
      ))}
      {trip.homeLeg && <Edge item={trip.homeLeg} end />}
    </ol>
  )
}

function DaysTimeline({ trip }) {
  return (
    <ol className="tl">
      {trip.days.map((d, i) => {
        const w = splitWhen(d.when)
        const sameAsPrev = i > 0 && trip.days[i - 1].when === d.when
        const last = i === trip.days.length - 1
        const who = peopleFor(trip, d.who)
        return (
          <li className="tl-item" key={d.when + d.title}>
            <div className="tl-rail">
              {!sameAsPrev && (
                <span className="tl-date">
                  <span className="tl-dow">{w.dow}</span>
                  <span className="tl-day">{w.day}</span>
                </span>
              )}
              {!last && <span className="tl-line" />}
            </div>
            {d.dayTrip ? (
              <div className="tl-trip">
                <DayTrip trip={d.dayTrip} when={d.when} />
              </div>
            ) : (
            <article className="tl-card tl-card--day">
              <div className="tl-head">
                <img src={asset(d.image || trip.image)} alt="" loading="lazy" />
                <span className="tl-text">
                  {(who.length > 0 || d.tag) && (
                    <span className="tl-who">
                      <AvatarStack people={who} size="sm" />
                      {d.tag && <span className="mono-label">{d.tag}</span>}
                    </span>
                  )}
                  <strong>{d.title}</strong>
                  {w.note && <span className="tl-sub">{w.note}</span>}
                </span>
              </div>
              {d.schedule ? (
                <ul className="sched">
                  {d.schedule.map(([t, what]) => (
                    <li key={t}>
                      <span className="sched-when">{t}</span>
                      <span>{what}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="bullets">
                  {d.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              )}
            </article>
            )}
          </li>
        )
      })}
    </ol>
  )
}
