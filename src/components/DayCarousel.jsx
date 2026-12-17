import { useRef, useState } from 'react'
import { asset } from '../lib.js'

// Photo on the left, a stacked deck of day cards on the right (stacked on phones).
// The focused card sits in the middle; neighbors peek out on both sides, smaller and faded.
// Tap a side card to jump to exactly that day; swipe, arrows, dots and arrow keys move too.
export default function DayCarousel({ days, fallbackImage }) {
  const [active, setActive] = useState(0)
  const drag = useRef(null)
  const swallowClick = useRef(false)
  const last = days.length - 1
  const go = (i) => setActive(Math.max(0, Math.min(last, i)))

  const onPointerDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY }
    swallowClick.current = false
  }
  const onPointerUp = (e) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      go(active + (dx < 0 ? 1 : -1))
      swallowClick.current = true // a swipe that ends on a card shouldn't also count as a tap
    }
  }
  const onCardClick = (i) => {
    if (swallowClick.current) {
      swallowClick.current = false
      return
    }
    if (i !== active) go(i)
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
          <div
            className="dc-deck"
            tabIndex={0}
            onKeyDown={onKey}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (drag.current = null)}
            aria-label="Days. Swipe, or use the arrow keys, to change day"
          >
            {days.map((d, i) => {
              const off = i - active
              const abs = Math.abs(off)
              return (
                <article
                  key={d.when}
                  className={`dc-card ${off === 0 ? 'is-active' : ''}`}
                  style={{ '--off': off, '--abs': abs, zIndex: 50 - abs }}
                  aria-hidden={off !== 0}
                  data-hidden={abs > 2 || undefined}
                  onClick={() => onCardClick(i)}
                >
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
              )
            })}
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
            <button type="button" onClick={() => go(active + 1)} disabled={active === last} aria-label="Next day">→</button>
          </div>
        </div>
      </div>
    </section>
  )
}
