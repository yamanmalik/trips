import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { asset } from '../lib.js'

const Back = ({ size = 16 }) => (
  <svg width={size * 0.62} height={size} viewBox="0 0 10 17" fill="none" aria-hidden="true">
    <path d="M8.5 1.5 1.5 8.5 8.5 15.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

// A day trip shown as a poster tile in the itinerary. Tapping it slides a
// near full-screen mini itinerary in from the right; swipe right, the back
// pill, Escape or the backdrop takes you back.
export default function DayTrip({ trip, when }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="dt-tile" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <img src={asset(trip.image)} alt="" loading="lazy" />
        <span className="dt-pill">Day trip</span>
        <span className="dt-tile-text">
          <strong>{trip.title}</strong>
          <span>{trip.sub}</span>
        </span>
        <span className="dt-go" aria-hidden="true">
          <svg width="10" height="16" viewBox="0 0 10 17" fill="none">
            <path d="M1.5 1.5 8.5 8.5 1.5 15.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      <Sheet trip={trip} when={when} open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function Sheet({ trip, when, open, onClose }) {
  const [shown, setShown] = useState(false) // mounted
  const [dx, setDx] = useState(0)
  const [drag, setDrag] = useState(false)
  const start = useRef(null)
  const sheet = useRef(null)

  useEffect(() => {
    if (open) {
      setShown(true)
      const prev = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      const onKey = (e) => e.key === 'Escape' && onClose()
      window.addEventListener('keydown', onKey)
      return () => {
        document.body.style.overflow = prev
        window.removeEventListener('keydown', onKey)
      }
    }
  }, [open, onClose])

  useEffect(() => {
    if (open && shown) sheet.current?.focus({ preventScroll: true })
  }, [open, shown])

  if (!shown) return null

  const down = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    start.current = { x: e.clientX, y: e.clientY, locked: false }
  }
  const move = (e) => {
    const s = start.current
    if (!s) return
    const x = e.clientX - s.x
    const y = e.clientY - s.y
    if (!s.locked) {
      if (Math.abs(x) < 10 && Math.abs(y) < 10) return
      if (Math.abs(y) > Math.abs(x) || x < 0) {
        start.current = null // vertical scroll wins
        return
      }
      s.locked = true
      setDrag(true)
    }
    setDx(Math.max(0, x))
  }
  const up = () => {
    if (!start.current) return
    const close = start.current.locked && dx > 90
    start.current = null
    setDrag(false)
    setDx(0)
    if (close) onClose()
  }

  const style = open && dx ? { transform: `translateX(${dx}px)` } : undefined
  const cls = `dt-sheet${open ? ' is-open' : ''}${drag ? ' is-drag' : ''}`

  return createPortal(
    <div className={`dt-layer${open ? ' is-open' : ''}`}>
      <div className="dt-backdrop" onClick={onClose} aria-hidden="true" />
      <section
        ref={sheet}
        tabIndex={-1}
        className={cls}
        style={style}
        role="dialog"
        aria-modal="true"
        aria-label={trip.title}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onTransitionEnd={(e) => e.target === e.currentTarget && !open && setShown(false)}
      >
        <header className="dt-hero">
          <img src={asset(trip.image)} alt="" draggable="false" />
          <button type="button" className="glass-btn dt-back" onClick={onClose}>
            <Back /> Itinerary
          </button>
          <div className="dt-hero-text">
            <p>Day trip · {when}</p>
            <h2>{trip.title}</h2>
          </div>
        </header>

        <div className="dt-body">
          {trip.from && (
            <div className="dt-route">
              <span>
                <b>{trip.from.code}</b>
                <small>{trip.from.name}</small>
              </span>
              <span className="dt-route-line">
                <em>{trip.ride}</em>
              </span>
              <span className="dt-route-to">
                <b>{trip.to.code}</b>
                <small>{trip.to.name}</small>
              </span>
            </div>
          )}

          <h3 className="dt-h">The day</h3>
          <ol className="dt-stops">
            {trip.stops.map((s) => (
              <li key={s.title}>
                <span className="dt-when">{s.when}</span>
                <strong>{s.title}</strong>
                {s.note && <span className="dt-note">{s.note}</span>}
              </li>
            ))}
          </ol>
          {trip.note && <p className="dt-foot">{trip.note}</p>}

          <button type="button" className="dt-return" onClick={onClose}>
            <Back size={14} /> Back to the itinerary
          </button>
          <p className="dt-hint">Swipe right to go back</p>
        </div>
      </section>
    </div>,
    document.body,
  )
}
