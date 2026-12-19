import { useEffect, useRef, useState } from 'react'
import { googleClientId, renderGoogleButton, signInWithGoogle, signOut } from '../expenses/api.js'
import { GoogleLogo } from '../expenses/ui.jsx'
import { useAuth } from '../auth.jsx'

export function SignInCard({ title = 'Sign in to open your trips', text }) {
  return (
    <section className="signin">
      <h2>{title}</h2>
      <p>{text || 'Sign in with Google. You’ll see the trips you’re on, with the plan and shared expenses.'}</p>
      <SignInButton />
      <p className="signin-fine">
        We use your Google name to match you to your trips. <a href="#/privacy">Privacy</a>
      </p>
    </section>
  )
}

export function SignInButton() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [gis, setGis] = useState(googleClientId ? 'loading' : 'off')
  const slot = useRef(null)
  useEffect(() => {
    if (!googleClientId || !slot.current) return
    let live = true
    renderGoogleButton(slot.current, { width: slot.current.parentElement.clientWidth, onError: setError })
      .then(() => live && setGis('on'))
      .catch(() => live && setGis('off'))
    return () => {
      live = false
    }
  }, [])
  if (gis !== 'off')
    return (
      <>
        {/* Our button is the look; Google's real button sits on top, nearly
            invisible, so the tap goes to Google and the popup names this site. */}
        <div className={`gsi-wrap${gis === 'on' ? ' is-ready' : ''}`}>
          <span className="signin-btn" aria-hidden="true">
            <GoogleLogo /> Continue with Google
          </span>
          <div ref={slot} className="gsi-slot" />
        </div>
        {error && <p className="xf-error">{error}</p>}
      </>
    )
  return (
    <>
      <button
        type="button"
        className="signin-btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setError('')
          try {
            await signInWithGoogle()
          } catch (e) {
            setError(e.message)
            setBusy(false)
          }
        }}
      >
        <GoogleLogo /> {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      {error && <p className="xf-error">{error}</p>}
    </>
  )
}

export function AccountButton() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])
  if (!user) return null
  const meta = user.user_metadata || {}
  const name = meta.full_name || meta.name || user.email
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <div className="acct-menu" ref={ref}>
      <button type="button" className="acct" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Account">
        {meta.avatar_url ? (
          <img src={meta.avatar_url} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className="av" style={{ background: '#5b6472' }}>
            {initials}
          </span>
        )}
        {name.split(' ')[0]}
      </button>
      {open && (
        <div className="acct-pop">
          <p>
            Signed in as {name}
            <br />
            {user.email}
          </p>
          <button type="button" onClick={() => signOut().then(() => (window.location.hash = '#/'))}>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
