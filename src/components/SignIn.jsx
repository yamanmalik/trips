import { useEffect, useRef, useState } from 'react'
import { googleClientId, renderGoogleButton, signOut } from '../expenses/api.js'
import { GoogleLogo } from '../expenses/ui.jsx'
import { useAuth } from '../auth.jsx'
import { deleteMyAccount } from '../accounts/api.js'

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
  // Google's script was blocked (usually a content blocker) or failed to load.
  return (
    <>
      <button type="button" className="signin-btn" onClick={() => window.location.reload()}>
        <GoogleLogo /> Try again
      </button>
      <p className="xf-error">
        Google sign-in was blocked. Turn off content blockers for this site, or allow accounts.google.com, then try
        again.
      </p>
    </>
  )
}

export function AccountButton() {
  const { user, profile } = useAuth()
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])
  if (!user) return null
  const meta = user.user_metadata || {}
  const name = profile?.display_name || meta.full_name || meta.name || user.email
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
          <a href="#/countries" onClick={() => setOpen(false)}>
            Edit my countries
          </a>
          <a href="#/leaderboard" onClick={() => setOpen(false)}>
            Leaderboard
          </a>
          <button type="button" onClick={() => signOut().then(() => (window.location.hash = '#/'))}>
            Sign out
          </button>
          <button type="button" className="acct-danger" onClick={() => setConfirm(true)}>
            Delete account
          </button>
        </div>
      )}
      {confirm && <DeleteAccount onClose={() => setConfirm(false)} />}
    </div>
  )
}

// Asks to type DELETE first, since this can't be undone.
function DeleteAccount({ onClose }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function go() {
    setBusy(true)
    setError('')
    try {
      await deleteMyAccount()
      window.location.hash = '#/'
      window.location.reload()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="del-title">
      <div className="modal-card">
        <h2 id="del-title">Delete your account?</h2>
        <p>This removes your sign-in, your profile and your countries, and takes you off the leaderboard. It can’t be undone.</p>
        <label className="onb-field">
          Type DELETE to confirm
          <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="characters" />
        </label>
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-plain" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-danger" disabled={text.trim() !== 'DELETE' || busy} onClick={go}>
            {busy ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </div>
    </div>
  )
}
