// Small shared pieces for the expenses screens.
import { useEffect, useRef } from 'react'

export const CATEGORIES = [
  { id: 'general', label: 'General', icon: '🧾', color: '#8e8e93' },
  { id: 'food', label: 'Food', icon: '🍜', color: '#ff9500' },
  { id: 'transport', label: 'Transport', icon: '🚕', color: '#007aff' },
  { id: 'lodging', label: 'Hotel', icon: '🏨', color: '#5856d6' },
  { id: 'flights', label: 'Flights', icon: '✈️', color: '#32ade6' },
  { id: 'activities', label: 'Activities', icon: '🎟️', color: '#ff2d55' },
  { id: 'shopping', label: 'Shopping', icon: '🛍️', color: '#af52de' },
  { id: 'groceries', label: 'Groceries', icon: '🛒', color: '#34c759' },
]
export const categoryOf = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0]

export function CategoryIcon({ id, payment }) {
  if (payment) {
    return (
      <span className="xp-cat xp-cat--pay" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 8h14l-4-4M20 16H6l4 4" />
        </svg>
      </span>
    )
  }
  const c = categoryOf(id)
  return (
    <span className="xp-cat" style={{ '--cat': c.color }} aria-hidden="true">
      {c.icon}
    </span>
  )
}

export function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div className="xp-spin" role="status">
      <span className="xp-spin-dot" />
      <span className="sr-only">{label}</span>
    </div>
  )
}

// A bottom sheet on phones, a centered dialog on wider screens.
export function Sheet({ title, onClose, onSubmit, submitLabel = 'Save', submitting, canSubmit = true, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    ref.current?.querySelector('[data-autofocus]')?.focus()
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])
  return (
    <div className="xs-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        ref={ref}
        className="xs"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault()
          if (canSubmit && !submitting) onSubmit()
        }}
      >
        <header className="xs-head">
          <button type="button" className="xs-link" onClick={onClose}>
            Cancel
          </button>
          <h2>{title}</h2>
          <button type="submit" className="xs-link xs-link--bold" disabled={!canSubmit || submitting}>
            {submitting ? 'Saving…' : submitLabel}
          </button>
        </header>
        <div className="xs-body">{children}</div>
      </form>
    </div>
  )
}

export function Seg({ value, options, onChange, label }) {
  return (
    <div className="seg xp-seg" role="tablist" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function fmtDate(iso, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', opts)
}

export function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
