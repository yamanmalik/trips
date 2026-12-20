import { useEffect, useState } from 'react'
import { tripCreators } from '../accounts/api.js'
import { avatarColor } from './Avatar.jsx'
import { flag } from '../data/countries.js'

let cache = null
export function useCreators() {
  const [map, setMap] = useState(cache || {})
  useEffect(() => {
    if (cache) return
    tripCreators()
      .then((rows) => {
        cache = Object.fromEntries(rows.map((r) => [r.trip_id, r]))
        setMap(cache)
      })
      .catch(() => {})
  }, [])
  return map
}

const initials = (n = '') =>
  n
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

// "Created by" row: the creator's circle and name; tapping opens their profile.
export default function CreatedBy({ tripId }) {
  const c = useCreators()[tripId]
  if (!c) return null
  const body = (
    <>
      <span className="av av--md" style={{ background: avatarColor(c.username || c.display_name) }}>
        {initials(c.display_name || c.username)}
      </span>
      <span className="created-by-main">
        <small>Created by</small>
        <b>
          {c.display_name || c.username} {flag(c.home_country)}
        </b>
      </span>
      {c.username && <span className="created-by-go">@{c.username} ›</span>}
    </>
  )
  return c.username ? (
    <a className="created-by" href={`#/u/${encodeURIComponent(c.username)}`}>
      {body}
    </a>
  ) : (
    <div className="created-by">{body}</div>
  )
}
