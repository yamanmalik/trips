import { useEffect, useRef, useState } from 'react'
import { asset } from '../lib.js'

// Photo on the left, swipeable day cards on the right (stacked on phones).
// Swiping uses native scroll-snap, so touch, trackpad and arrow buttons all work.
export default function DayCarousel({ days, fallbackImage }) {
  const track = useRef(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const el = track.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const cards = [...el.children]
        const mid = el.scrollLeft + el.clientWidth / 2
        let best = 0
        let bestDist = Infinity
        cards.forEach((c, i) => {
          const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid)
          if (d < bestDist) {
            bestDist = d
            best = i
          }
        })
        setActive(best)
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const go = (i) => {
    const el = track.current
    const card = el?.children[Math.max(0, Math.min(days.length - 1, i))]
    if (!card) return
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' })
  }

  const onKey = (e) => {
    if (e.key === 'ArrowRight') go(active + 1)
    if (e.key === 'ArrowLeft') go(active - 1)
  }

  return (
    <section className="block reveal">
      <h2 className="block-title">Day by day</h2>
      <div className="dc">
        <div className="dc-photo">
          {days.map((d, i) => (
            <img
              key={d.when}
              src={asset(d.image || fallbackImage)}
              alt=""
              loading={i < 2 ? 'eager' : 'lazy'}
              className={i === active ? 'is-on' : ''}
            />
          ))}
          <div className="dc-photo-cap">
            <span>{days[active].when}</span>
            <strong>{days[active].title}</strong>
          </div>
        </div>

        <div className="dc-side">
          <div className="dc-track" ref={track} tabIndex={0} onKeyDown={onKey} aria-label="Days, swipe to see the next day">
            {days.map((d, i) => (
              <article key={d.when} className={`dc-card ${i === active ? 'is-active' : ''}`} onClick={() => go(i)}>
                <div className="dc-card-head">
                  <span className="dc-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="eyebrow">{d.when}</span>
                </div>
                <h3 className="dc-title">{d.title}</h3>
                <ul className="list">
                  {d.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="dc-nav">
            <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous day">←</button>
            <div className="dc-dots">
              {days.map((d, i) => (
                <button
                  type="button"
                  key={d.when}
                  className={i === active ? 'is-on' : ''}
                  onClick={() => go(i)}
                  aria-label={`Go to ${d.when}`}
                />
              ))}
            </div>
            <button type="button" onClick={() => go(active + 1)} disabled={active === days.length - 1} aria-label="Next day">→</button>
          </div>
        </div>
      </div>
    </section>
  )
}
