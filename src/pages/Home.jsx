import { trips } from '../data/trips.js'
import { asset, tripStatus } from '../lib.js'

export default function Home() {
  const sorted = [...trips].sort((a, b) => a.start.localeCompare(b.start))
  return (
    <main className="home">
      <header className="home-head">
        <p className="eyebrow">2026 – 2027</p>
        <h1>Upcoming trips</h1>
      </header>

      <section className="tiles">
        {sorted.map((t, i) => {
          const status = tripStatus(t)
          return (
            <a
              key={t.id}
              href={`#/${t.id}`}
              className="tile"
              style={{ '--accent': t.accent, '--i': i }}
            >
              <img className="tile-img" src={asset(t.image)} alt="" loading={i === 0 ? 'eager' : 'lazy'} />
              {t.image2 && <img className="tile-img tile-img--split" src={asset(t.image2)} alt="" loading="lazy" />}
              <div className="tile-shade" />
              <div className="tile-body">
                <span className={`pill pill--${status.tone}`}>{status.label}</span>
                <h2>
                  {t.title} <em>{t.year}</em>
                </h2>
                <p className="tile-sub">{t.subtitle}</p>
                <p className="tile-date">{t.dateLabel}</p>
              </div>
              <span className="tile-arrow" aria-hidden="true">→</span>
            </a>
          )
        })}
      </section>
    </main>
  )
}
