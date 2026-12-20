import { useState } from 'react'
import { asset } from '../lib.js'
import { SignInButton } from '../components/SignIn.jsx'
import * as acct from '../accounts/api.js'
import UsernameField from '../components/UsernameField.jsx'

const TICKER = ['Beijing', 'Shanghai', 'Zhangjiajie', 'Chongqing', 'Hong Kong', 'London', 'Monaco', 'Nice', 'New York']

// Signed-out landing: a city photo, a ticker of where the crew is headed, and
// sign up / sign in with Google or email. First-timers land on "Create account".
export default function Login() {
  const [mode, setMode] = useState('signup') // signup | signin | forgot | sent
  const [form, setForm] = useState({ first: '', last: '', username: '', email: '', password: '' })
  const [nameFree, setNameFree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [exists, setExists] = useState(false)
  const [sent, setSent] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const go = (m) => {
    setMode(m)
    setError('')
    setExists(false)
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setExists(false)
    if (mode === 'signup' && (!acct.validName(form.first) || !acct.validName(form.last)))
      return setError('Add your first and last name, using letters only. Dashes are fine (Mary-Jane).')
    if (mode === 'signup' && !nameFree) return setError('Pick a username that isn’t taken.')
    if (mode !== 'forgot' && mode !== 'signin' && form.password.length < 8) return setError('Use at least 8 characters for your password.')
    setBusy(true)
    try {
      if (mode === 'signup') {
        await acct.signUp(form)
        setSent('confirm')
        setMode('sent')
      } else if (mode === 'signin') {
        await acct.signIn(form)
      } else if (mode === 'forgot') {
        await acct.sendReset(form.email)
        setSent('reset')
        setMode('sent')
      }
    } catch (err) {
      setError(err.message)
      setExists(err.code === 'exists')
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setBusy(true)
    setError('')
    try {
      if (sent === 'confirm') await acct.resendConfirm(form.email)
      else await acct.sendReset(form.email)
      setError('Sent again. It can take a minute, and check spam too.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const titles = {
    signup: ['Where to next?', 'Plan trips with your crew, split costs and count the countries you’ve been to.'],
    signin: ['Where to next?', 'Plan trips with your crew, split costs and count the countries you’ve been to.'],
    forgot: ['Reset your password', 'Enter the email you signed up with and we’ll send you a link.'],
    sent: [
      'Check your email',
      sent === 'confirm'
        ? `We sent a link to ${form.email}. Tap it to confirm your account, then you’re in.`
        : `If ${form.email} has an account, a reset link is on its way. It works once, for 1 hour.`,
    ],
  }
  const [title, lede] = titles[mode]

  return (
    <main className="login">
      <div className="login-photo" aria-hidden="true">
        <img src={asset('img/nyc.jpg')} alt="" />
      </div>
      <p className="login-brand">
        <span className="splash-mark" aria-hidden="true">T</span>TripPlanner
      </p>
      <div className="login-ticker" aria-hidden="true">
        <div className="login-ticker-track">
          {[...TICKER, ...TICKER].map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </div>
      </div>

      <div className="login-body">
        <h1 className="login-title">{title}</h1>
        <p className="login-lede">{lede}</p>

        {(mode === 'signup' || mode === 'signin') && (
          <>
            <div className="login-seg" role="tablist" aria-label="Sign in or create an account">
              <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => go('signin')}>
                Sign in
              </button>
              <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => go('signup')}>
                Create account
              </button>
            </div>
            <SignInButton />
            <p className="login-or">
              <span>or with email</span>
            </p>
          </>
        )}

        {mode !== 'sent' ? (
          <form className="login-form" onSubmit={submit} noValidate>
            {mode === 'signup' && (
              <div className="login-names">
                <label>
                  <span className="sr-only">First name</span>
                  <input value={form.first} onChange={set('first')} placeholder="First name" autoComplete="given-name" maxLength={40} required />
                </label>
                <label>
                  <span className="sr-only">Last name</span>
                  <input value={form.last} onChange={set('last')} placeholder="Last name" autoComplete="family-name" maxLength={40} required />
                </label>
              </div>
            )}
            {mode === 'signup' && <UsernameField value={form.username} onChange={(v) => setForm((f) => ({ ...f, username: v }))} onStatus={setNameFree} />}
            <label>
              <span className="sr-only">Email</span>
              <input type="email" value={form.email} onChange={set('email')} placeholder="Email" autoComplete="email" inputMode="email" required />
            </label>
            {mode !== 'forgot' && (
              <label>
                <span className="sr-only">Password</span>
                <input
                  type="password"
                  value={form.password}
                  onChange={set('password')}
                  placeholder={mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={8}
                  required
                />
              </label>
            )}
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            {exists && mode === 'signup' && (
              <div className="login-exists">
                <button type="button" className="login-link" onClick={() => go('signin')}>
                  Sign in instead
                </button>
                <button type="button" className="login-link" onClick={() => go('forgot')}>
                  Reset password
                </button>
              </div>
            )}
            <button type="submit" className="login-cta" disabled={busy || !form.email || (mode === 'signup' && !nameFree)}>
              {busy ? 'One moment…' : mode === 'signup' ? 'Create account' : mode === 'signin' ? 'Sign in' : 'Send reset link'}
            </button>
            {mode === 'signin' && (
              <button type="button" className="login-link" onClick={() => go('forgot')}>
                Forgot password?
              </button>
            )}
            {mode === 'forgot' && (
              <button type="button" className="login-link" onClick={() => go('signin')}>
                Back to sign in
              </button>
            )}
          </form>
        ) : (
          <div className="login-form">
            {error && (
              <p className="login-error" role="status">
                {error}
              </p>
            )}
            <button type="button" className="login-cta" onClick={() => go('signin')}>
              Back to sign in
            </button>
            <button type="button" className="login-link" onClick={resend} disabled={busy}>
              Didn’t get it? Send again
            </button>
          </div>
        )}

        <p className="login-fine">
          By continuing you agree to the <a href="#/privacy">Privacy notice</a> · <a href="#/leaderboard">Leaderboard</a>
        </p>
      </div>
    </main>
  )
}

// After a password-reset link: choose a new password, then carry on.
export function SetPassword({ onDone }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (pw.length < 8) return setError('Use at least 8 characters.')
    setBusy(true)
    setError('')
    try {
      await acct.setPassword(pw)
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login login--plain">
      <p className="login-brand">
        <span className="splash-mark" aria-hidden="true">T</span>TripPlanner
      </p>
      <div className="login-body">
        <h1 className="login-title">Choose a new password</h1>
        <p className="login-lede">You’re signed in. Pick a new password for next time.</p>
        <form className="login-form" onSubmit={submit} noValidate>
          <label>
            <span className="sr-only">New password</span>
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (8+ characters)" autoComplete="new-password" minLength={8} required />
          </label>
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="login-cta" disabled={busy}>
            {busy ? 'Saving…' : 'Save password'}
          </button>
        </form>
      </div>
    </main>
  )
}

// Shown to anyone signed in without a username (Google sign-ups and older accounts) until they pick one.
export function PickUsername({ onDone }) {
  const [name, setName] = useState('')
  const [free, setFree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (!free) return
    setBusy(true)
    setError('')
    try {
      await acct.setMyUsername(name)
      await onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login login--plain">
      <p className="login-brand">
        <span className="splash-mark" aria-hidden="true">T</span>TripPlanner
      </p>
      <div className="login-body">
        <h1 className="login-title">Pick a username</h1>
        <p className="login-lede">Everyone on TripPlanner now has one. It’s how friends will find you and add you to trips.</p>
        <form className="login-form" onSubmit={submit} noValidate>
          <UsernameField value={name} onChange={setName} onStatus={setFree} />
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="login-cta" disabled={busy || !free}>
            {busy ? 'Saving…' : 'Continue'}
          </button>
        </form>
      </div>
    </main>
  )
}
