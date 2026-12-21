// Opening a trip invite link: join, then go to the trip. Signed out, the link is kept
// until after sign-up or sign-in (including the email confirm round trip).
import { useEffect, useState } from 'react'
import { useAuth } from '../auth.jsx'
import Login from '../pages/Login.jsx'
import { joinByLink } from './api.js'

const KEY = 'tp.join'
export const pendingJoin = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export default function Join({ token }) {
  const auth = useAuth()
  const [err, setErr] = useState('')
  const tok = /^[a-f0-9]{24}$/.test(token || '') ? token : null
  useEffect(() => {
    if (!tok) return
    if (auth.status === 'signedOut') localStorage.setItem(KEY, tok)
    if (auth.status !== 'ready') return
    localStorage.removeItem(KEY)
    joinByLink(tok)
      .then((id) => (window.location.hash = `#/t/${id}`))
      .catch((e) => setErr(e.message))
  }, [auth.status, tok])
  if (auth.status === 'signedOut') return <Login />
  return (
    <main className="it-empty">
      <a className="back-link" href="#/">‹ Trips</a>
      <h1>{!tok || err ? 'This invite link doesn’t work' : 'Joining the trip…'}</h1>
      {(err || !tok) && <p>{err || 'Ask whoever sent it for a new link.'}</p>}
    </main>
  )
}
