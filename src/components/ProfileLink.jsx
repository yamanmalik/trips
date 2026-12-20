import { useEffect, useState } from 'react'
import { useAuth } from '../auth.jsx'
import { tripMemberUsernames } from '../accounts/api.js'

const cache = {}

// member_id -> username for a trip's linked participants (signed-in users only).
export function useTripUsernames(tripId) {
  const auth = useAuth()
  const [map, setMap] = useState(cache[tripId] || {})
  useEffect(() => {
    if (!auth.user || !tripId) return
    if (cache[tripId]) return setMap(cache[tripId])
    tripMemberUsernames(tripId)
      .then((rows) => setMap((cache[tripId] = Object.fromEntries((rows || []).map((r) => [r.member_id, r.username])))))
      .catch(() => {})
  }, [auth.user?.id, tripId])
  return map
}

// Wraps a row in a link to someone's profile when they have a username; otherwise renders it as is.
export function ProfileLink({ username, className = '', children }) {
  if (!username) return <div className={className}>{children}</div>
  return (
    <a className={`${className} profile-link`} href={`#/u/${encodeURIComponent(username)}`} aria-label={`Open @${username}'s profile`}>
      {children}
    </a>
  )
}
