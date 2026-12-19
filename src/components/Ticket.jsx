import Arrivals from './Arrivals.jsx'

// Boarding-pass card: merged arrivals on top, a perforated tear line, then three stats.
export default function Ticket({ trip, stat, title }) {
  const third = stat || trip.stat
  return (
    <div className="ticket">
      <div className="ticket-top">
        {title && <p className="ticket-title">{title}</p>}
        {trip.arrivals && <Arrivals trip={trip} />}
      </div>
      <div className="perf" aria-hidden="true" />
      <dl className="ticket-stats">
        <div>
          <dt>Dates</dt>
          <dd>{trip.shortDates}</dd>
        </div>
        <div>
          <dt>Length</dt>
          <dd>{trip.length}</dd>
        </div>
        {third && (
          <div>
            <dt>{third.label}</dt>
            <dd>{third.value}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}
