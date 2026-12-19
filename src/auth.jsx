// Who is signed in, and which trips they're on. Trips come from the site's data;
// membership comes from the database (matched by Google name, or linked by the owner).
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { trips } from './data/trips.js'
import * as api from './expenses/api.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// The participant an admin most likely is, from their Google name.
export function guessSelf(trip, user) {
  const full = (user?.user_metadata?.full_name || user?.user_metadata?.name || '').toLowerCase().trim()
  const ps = trip.participants || []
  const first = (n) => n.split(' ')[0].toLowerCase()
  return (ps.find((p) => p.name.toLowerCase() === full) || ps.find((p) => full && first(p.name) === full.split(' ')[0]) || ps[0])?.id
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined)
  const [info, setInfo] = useState({ status: 'loading', mine: {}, admin: false })

  useEffect(() => {
    api.supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = api.supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = useCallback(async () => {
    const user = session?.user
    if (!user) return
    try {
      await api.linkMe()
      const admin = await api.isAdmin()
      if (admin) {
        // The owner's sign-in creates each trip's expense group and keeps its
        // participant list in step with the site's data.
        for (const t of trips) if (t.participants?.length) await api.ensureGroup(t, guessSelf(t, user))
      }
      const rows = await api.myTrips()
      setInfo({ status: 'ready', admin, mine: Object.fromEntries(rows.map((r) => [r.trip_id, r.member_id])) })
    } catch (e) {
      setInfo({ status: 'error', error: e.message, mine: {}, admin: false })
    }
  }, [session?.user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (session === null) setInfo({ status: 'signedOut', mine: {}, admin: false })
    else if (session) refresh()
  }, [session, refresh])

  const user = session?.user
  const value = {
    session,
    user,
    status: session === undefined ? 'loading' : info.status,
    admin: info.admin,
    error: info.error,
    canSee: (tripId) => !!info.mine[tripId],
    memberOf: (tripId) => info.mine[tripId],
    refresh,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
