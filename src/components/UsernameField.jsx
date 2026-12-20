import { useEffect, useState } from 'react'
import { usernameAvailable, USERNAME } from '../accounts/api.js'

// Username box with a live "available / taken" check. Calls onStatus(true) only when the name is free.
export default function UsernameField({ value, onChange, onStatus }) {
  const [state, setState] = useState('idle') // idle | bad | checking | free | taken | error
  useEffect(() => {
    const v = value.trim()
    if (!v) return setState('idle')
    if (!USERNAME.test(v)) return setState('bad')
    setState('checking')
    let live = true
    const t = setTimeout(() => {
      usernameAvailable(v)
        .then((ok) => live && setState(ok ? 'free' : 'taken'))
        .catch(() => live && setState('error'))
    }, 350)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [value])
  useEffect(() => onStatus?.(state === 'free'), [state, onStatus])
  const msg = {
    idle: '3–30 letters, numbers, dots or underscores',
    bad: v3(value),
    checking: 'Checking…',
    free: `@${value.trim()} is yours`,
    taken: `@${value.trim()} is already taken. Try another.`,
    error: 'Couldn’t check right now. Try again.',
  }[state]
  return (
    <label className={`username-field username-field--${state}`}>
      <span className="sr-only">Username</span>
      <span className="username-box">
        <span aria-hidden="true">@</span>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\s/g, ''))}
          placeholder="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={30}
          required
        />
      </span>
      <span className="username-msg" role="status">
        {msg}
      </span>
    </label>
  )
}

function v3(value) {
  const v = value.trim()
  if (v.length < 3) return 'At least 3 characters'
  if (v.length > 30) return 'Up to 30 characters'
  return 'Only letters, numbers, dots and underscores'
}
