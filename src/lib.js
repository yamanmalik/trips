import { useEffect, useRef } from 'react'

export const asset = (path) => import.meta.env.BASE_URL + path

const DAY = 86400000
const parse = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function tripStatus(trip, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const start = parse(trip.start)
  const end = parse(trip.end)
  const days = Math.round((start - today) / DAY)
  if (today > end) return { label: 'Done', tone: 'past' }
  if (today >= start) return { label: 'Happening now', tone: 'now' }
  if (days === 1) return { label: 'Tomorrow', tone: 'soon' }
  return { label: `In ${days} days`, tone: days <= 30 ? 'soon' : 'later' }
}

export const money = (n) => '$' + n.toLocaleString('en-US')

// Adds .is-visible to elements with .reveal as they scroll into view.
export function useReveal() {
  const ref = useRef(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const els = root.querySelectorAll('.reveal')
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible')
            io.unobserve(e.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return ref
}
