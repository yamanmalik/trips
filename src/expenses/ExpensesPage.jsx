import { useCallback, useEffect, useMemo, useState } from 'react'
import { Avatar } from '../components/Avatar.jsx'
import { useTripUsernames, ProfileLink } from '../components/ProfileLink.jsx'
import { Chevron } from '../components/Icons.jsx'
import * as api from './api.js'
import { useAuth } from '../auth.jsx'
import { splitMembers, tripHref } from '../itineraries/expenses.js'
import { SignInButton } from '../components/SignIn.jsx'
import { computeBalances, convertMinor, fetchRates, formatMoney, simplifyDebts, CURRENCIES } from './money.js'
import ExpenseSheet, { PaymentSheet } from './ExpenseSheet.jsx'
import { CategoryIcon, GoogleLogo, Seg, Spinner, categoryOf, fmtDate } from './ui.jsx'

const person = (m) => m && { id: m.member_id, name: m.name, initials: m.initials }
const first = (name = '') => name.split(' ')[0]

// onInvite: set for trips people made, where inviting is the trip's own invite.
export default function ExpensesPage({ trip, invite, onInvite }) {
  const auth = useAuth()
  const session = auth.session
  const user = auth.user
  const admin = auth.admin
  const [state, setState] = useState({ status: 'loading' })

  const load = useCallback(async () => {
    if (!user) return
    try {
      await api.linkMe()
      const data = await api.loadGroup(trip.id)
      const me = data.members.find((m) => m.user_id === user.id)
      if (!me || !data.group) setState({ status: invite ? 'claim' : 'outsider' })
      else setState({ status: 'ready', ...data, me })
    } catch (e) {
      setState({ status: 'error', error: e.message })
    }
  }, [trip, user, invite])

  useEffect(() => {
    if (session === null) setState({ status: 'signedOut' })
    else if (session) load()
  }, [session, load])

  // Refresh when coming back to the tab, so friends' new expenses show up.
  useEffect(() => {
    if (state.status !== 'ready') return
    const onVis = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [state.status, load])

  let body
  if (session === undefined || state.status === 'loading') body = <Spinner />
  else if (state.status === 'signedOut') body = <SignIn trip={trip} />
  else if (state.status === 'error') body = <Problem message={state.error} onRetry={load} user={user} />
  else if (state.status === 'claim') body = <Claim trip={trip} code={invite} user={user} onDone={async () => { await auth.refresh(); await load() }} />
  else if (state.status === 'outsider') body = <Outsider trip={trip} user={user} />
  else body = <Dashboard trip={trip} data={state} admin={admin} user={user} reload={load} onInvite={onInvite} />

  return (
    <main className="xp">
      <header className="xp-top">
        <a className="xp-back" href={tripHref(trip)}>
          <svg width="10" height="17" viewBox="0 0 10 17" fill="none" aria-hidden="true">
            <path d="M8.5 1.5 1.5 8.5 8.5 15.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {trip.title}
        </a>
      </header>
      <div className="xp-wrap">
        <div className="xp-title">
          <p className="mono-label">
            {trip.title} {trip.year}
          </p>
          <h1>Expenses</h1>
        </div>
        {body}
      </div>
    </main>
  )
}

function SignIn({ trip }) {
  return (
    <section className="xp-card xp-center">
      <div className="xp-hero-icons" aria-hidden="true">
        {(trip.participants || []).slice(0, 4).map((p) => (
          <Avatar key={p.id} person={p} size="lg" />
        ))}
      </div>
      <h2>Split costs for this trip</h2>
      <p className="xp-muted">Add what you paid, split it any way, and see who owes whom in any currency. Only people on this trip can see it.</p>
      <SignInButton />
      <p className="xp-fine">
        We only use your name and email to match you to this trip. <a href="#/privacy">Privacy</a>
      </p>
    </section>
  )
}

function Who({ user }) {
  return (
    <p className="xp-who">
      Signed in as {user?.email} ·{' '}
      <button type="button" className="xp-textbtn" onClick={() => api.signOut()}>
        Sign out
      </button>
    </p>
  )
}

function Problem({ message, onRetry, user }) {
  return (
    <section className="xp-card xp-center">
      <h2>Something went wrong</h2>
      <p className="xp-muted">{message}</p>
      <button type="button" className="xp-btn" onClick={onRetry}>
        Try again
      </button>
      <Who user={user} />
    </section>
  )
}

function Outsider({ trip, user }) {
  return (
    <section className="xp-card xp-center">
      <h2>You're not on this trip's expenses yet</h2>
      <p className="xp-muted">Your Google name didn’t match anyone on the {trip.title} trip. Ask Yaman to link your account.</p>
      <Who user={user} />
    </section>
  )
}

function Claim({ trip, code, user, onDone }) {
  const [slots, setSlots] = useState(null)
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const googleName = (user?.user_metadata?.full_name || '').toLowerCase()

  useEffect(() => {
    api
      .openSlots(trip.id, code)
      .then((rows) => {
        setSlots(rows)
        const match =
          rows.find((r) => !r.claimed && r.name.toLowerCase() === googleName) ||
          rows.find((r) => !r.claimed && googleName && first(r.name).toLowerCase() === googleName.split(' ')[0])
        if (match) setPick(match.member_id)
      })
      .catch((e) => setError(e.message))
  }, [trip.id, code, googleName])

  if (!slots && !error) return <Spinner />
  if (slots && !slots.length)
    return (
      <section className="xp-card xp-center">
        <h2>This invite link doesn't work</h2>
        <p className="xp-muted">It may have been replaced with a new one. Ask for a fresh link.</p>
        <Who user={user} />
      </section>
    )

  return (
    <section>
      <p className="xp-lead">Which one are you? You'll only need to do this once.</p>
      <div className="group">
        {(slots || []).map((s) => (
          <label className={`row xp-pick ${s.claimed ? 'is-taken' : ''}`} key={s.member_id}>
            <input type="radio" name="me" value={s.member_id} checked={pick === s.member_id} disabled={s.claimed} onChange={() => setPick(s.member_id)} />
            <Avatar person={{ id: s.member_id, name: s.name, initials: s.initials }} size="lg" />
            <span className="row-main">{s.name}</span>
            {s.claimed && <span className="chip">Joined</span>}
          </label>
        ))}
      </div>
      {error && <p className="xf-error">{error}</p>}
      <button
        type="button"
        className="xp-btn xp-btn--wide"
        disabled={!pick || busy}
        onClick={async () => {
          setBusy(true)
          setError('')
          try {
            await api.claim(trip.id, pick, code)
            window.history.replaceState(null, '', `#/${trip.id}/expenses`)
            await onDone()
          } catch (e) {
            setError(e.message)
            setBusy(false)
          }
        }}
      >
        {busy ? 'Joining…' : 'Join the trip'}
      </button>
      <Who user={user} />
    </section>
  )
}

// ---------------------------------------------------------------- dashboard

function useRates(base) {
  const [rates, setRates] = useState(null)
  useEffect(() => {
    let live = true
    fetchRates(base)
      .then((r) => live && setRates(r))
      .catch(() => live && setRates({ [base]: 1 }))
    return () => {
      live = false
    }
  }, [base])
  return rates
}

function Dashboard({ trip, data, admin, user, reload, onInvite }) {
  const { group, members, expenses, me } = data
  const base = group.base_currency
  const rates = useRates(base)
  const handles = useTripUsernames(trip.id)
  const [tab, setTab] = useState('expenses')
  const [sheet, setSheet] = useState(null) // { kind: 'expense'|'payment', item?, suggestion? }
  const [display, setDisplay] = useState(() => localStorage.getItem('xp:display') || base)
  const byId = useMemo(() => Object.fromEntries(members.map((m) => [m.member_id, m])), [members])
  const ordered = useMemo(() => {
    const order = (trip.participants || []).map((p) => p.id)
    return [...members].sort((a, b) => order.indexOf(a.member_id) - order.indexOf(b.member_id))
  }, [members, trip])

  const { balances, paid, owed } = useMemo(
    () => computeBalances(expenses, members.map((m) => m.member_id), base),
    [expenses, members, base],
  )
  const settle = useMemo(() => simplifyDebts(balances), [balances])

  const dispRate = display === base ? 1 : rates?.[display]
  const showCur = dispRate ? display : base
  const show = (v, opts) => formatMoney(dispRate ? convertMinor(v, base, display, dispRate) : v, showCur, opts)

  const mine = balances[me.member_id] || 0
  const totalSpend = Object.values(owed).reduce((a, b) => a + b, 0)

  const saveAndReload = async (payload) => {
    await api.saveExpense(payload)
    setSheet(null)
    await reload()
  }
  const deleteAndReload = async (id) => {
    await api.deleteExpense(id)
    setSheet(null)
    await reload()
  }

  const name = (id) => (id === me.member_id ? 'You' : first(byId[id]?.name) || id)
  const sheetProps = { trip, group, members: ordered, me, rates, onClose: () => setSheet(null), onSave: saveAndReload, onDelete: deleteAndReload }

  return (
    <div className="xp-grid">
      <aside className="xp-side">
        <section className="xp-summary">
          <p className="xp-summary-label">
            {mine > 0 ? 'You are owed' : mine < 0 ? 'You owe' : 'You are all settled up'}
          </p>
          <p className={`xp-summary-amt ${mine > 0 ? 'is-pos' : mine < 0 ? 'is-neg' : ''}`}>{show(Math.abs(mine))}</p>
          <dl className="xp-summary-stats">
            <div>
              <dt>Trip total</dt>
              <dd>{show(totalSpend)}</dd>
            </div>
            <div>
              <dt>You paid</dt>
              <dd>{show(paid[me.member_id] || 0)}</dd>
            </div>
            <div>
              <dt>Your share</dt>
              <dd>{show(owed[me.member_id] || 0)}</dd>
            </div>
          </dl>
          <div className="xp-actions">
            <button type="button" className="xp-btn" onClick={() => setSheet({ kind: 'expense' })}>
              <span aria-hidden="true">＋</span> Add expense
            </button>
            <button type="button" className="xp-btn xp-btn--ghost" onClick={() => setSheet({ kind: 'payment' })}>
              Settle up
            </button>
          </div>
        </section>

        <div className="xp-display">
          <label>
            Show totals in{' '}
            <select
              value={display}
              onChange={(e) => {
                setDisplay(e.target.value)
                localStorage.setItem('xp:display', e.target.value)
              }}
            >
              {[...new Set([base, 'CAD', ...(trip.currencies || []), ...CURRENCIES])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {display !== base && dispRate && <span>at today's rate</span>}
        </div>

      </aside>

      <section className="xp-main">
        <Seg
          value={tab}
          onChange={setTab}
          label="View"
          options={[
            { value: 'expenses', label: `Expenses${expenses.length ? ` · ${expenses.length}` : ''}` },
            { value: 'balances', label: 'Balances' },
          ]}
        />
        {tab === 'expenses' ? (
          <ExpenseList expenses={expenses} me={me} name={name} onOpen={(e) => setSheet({ kind: e.kind, item: e })} onAdd={() => setSheet({ kind: 'expense' })} />
        ) : (
          <Balances
            members={ordered}
            balances={balances}
            settle={settle}
            me={me}
            name={name}
            show={show}
            handles={handles}
            made={trip.made}
            onRecord={(s) => setSheet({ kind: 'payment', suggestion: s })}
          />
        )}
      </section>

      <div className="xp-side-extra">
          {onInvite ? <InvitePeople onInvite={onInvite} /> : <InviteRow trip={trip} admin={admin} />}
          {admin && !trip.made && <People trip={trip} members={ordered} me={me} reload={reload} />}
          <Who user={user} />
        </div>

      {sheet?.kind === 'expense' && <ExpenseSheet {...sheetProps} members={splitMembers(trip, ordered, sheet.item)} expense={sheet.item} />}
      {sheet?.kind === 'payment' && <PaymentSheet {...sheetProps} payment={sheet.item} suggestion={sheet.suggestion} />}
    </div>
  )
}

function ExpenseList({ expenses, me, name, onOpen, onAdd }) {
  if (!expenses.length)
    return (
      <div className="xp-empty">
        <p className="xp-empty-icon" aria-hidden="true">🧾</p>
        <p>No expenses yet.</p>
        <button type="button" className="xp-btn" onClick={onAdd}>
          Add the first one
        </button>
      </div>
    )
  const days = []
  for (const e of expenses) {
    const last = days[days.length - 1]
    if (last && last.date === e.spent_on) last.items.push(e)
    else days.push({ date: e.spent_on, items: [e] })
  }
  return days.map((d) => (
    <section className="group-wrap xp-day" key={d.date}>
      <h2 className="group-label">{fmtDate(d.date)}</h2>
      <div className="group">
        {d.items.map((e) => (
          <ExpenseRow key={e.id} e={e} me={me} name={name} onOpen={() => onOpen(e)} />
        ))}
      </div>
    </section>
  ))
}

function ExpenseRow({ e, me, name, onOpen }) {
  const myShare = e.shares.find((s) => s.member_id === me.member_id)?.amount_minor || 0
  const iPaid = e.paid_by === me.member_id
  let note
  let tone = ''
  if (e.kind === 'payment') {
    const to = e.shares[0]?.member_id
    note = null
    tone = ''
    return (
      <button type="button" className="row xp-row" onClick={onOpen}>
        <CategoryIcon payment />
        <span className="row-main xp-row-main">
          <strong>
            {name(e.paid_by)} paid {name(to) === 'You' ? 'you' : name(to)}
          </strong>
          <span className="row-sub">Payment</span>
        </span>
        <span className={`xp-amt ${tone}`}>
          {iPaid ? <small>you paid</small> : to === me.member_id ? <small>you received</small> : null}
          {formatMoney(e.amount_minor, e.currency)}
        </span>
      </button>
    )
  }
  if (iPaid && e.amount_minor - myShare > 0) {
    note = { label: 'you lent', amt: e.amount_minor - myShare }
    tone = 'is-pos'
  } else if (!iPaid && myShare > 0) {
    note = { label: 'you borrowed', amt: myShare }
    tone = 'is-neg'
  }
  return (
    <button type="button" className="row xp-row" onClick={onOpen}>
      <CategoryIcon id={e.category} />
      <span className="row-main xp-row-main">
        <strong>{e.description}</strong>
        <span className="row-sub">
          {name(e.paid_by)} paid {formatMoney(e.amount_minor, e.currency)}
        </span>
      </span>
      <span className={`xp-amt ${tone}`}>
        {note ? (
          <>
            <small>{note.label}</small>
            {formatMoney(note.amt, e.currency)}
          </>
        ) : (
          <small>not involved</small>
        )}
      </span>
    </button>
  )
}

function Balances({ members, balances, settle, me, name, show, onRecord, handles = {}, made }) {
  return (
    <>
      <section className="group-wrap">
        <h2 className="group-label">Everyone</h2>
        <div className="group">
          {members.map((m) => {
            const v = balances[m.member_id] || 0
            return (
              <ProfileLink className="row" key={m.member_id} username={handles[m.member_id]}>
                <Avatar person={person(m)} size="lg" />
                <span className="row-main xp-row-main">
                  <strong>{m.member_id === me.member_id ? `${first(m.name)} (you)` : m.name}</strong>
                  <span className="row-sub">{m.user_id ? (v > 0 ? 'gets back' : v < 0 ? 'owes' : 'settled up') : made ? 'left the trip' : 'hasn’t joined yet'}</span>
                </span>
                <span className={`xp-amt ${v > 0 ? 'is-pos' : v < 0 ? 'is-neg' : ''}`}>{v ? show(Math.abs(v)) : '—'}</span>
              </ProfileLink>
            )
          })}
        </div>
      </section>

      <section className="group-wrap">
        <h2 className="group-label">Suggested payments</h2>
        <div className="group">
          {settle.length ? (
            settle.map((s) => (
              <div className="row xp-settle" key={s.from + s.to}>
                <span className="xp-settle-who">
                  <strong>{name(s.from)}</strong>
                  <span className="xp-settle-arrow" aria-hidden="true">→</span>
                  <strong>{name(s.to)}</strong>
                </span>
                <span className="xp-amt">{show(s.amount)}</span>
                <button type="button" className="xp-mini" onClick={() => onRecord(s)}>
                  Record
                </button>
              </div>
            ))
          ) : (
            <p className="row xp-muted">Everyone is settled up. 🎉</p>
          )}
        </div>
        <p className="group-note">The fewest payments that settle everyone. Record one once the money is sent.</p>
      </section>
    </>
  )
}

function InvitePeople({ onInvite }) {
  return (
    <section className="group-wrap">
      <h2 className="group-label">Invite</h2>
      <div className="group">
        <button type="button" className="row xp-row" onClick={onInvite}>
          <span className="row-main">Invite people to this trip</span>
          <Chevron />
        </button>
      </div>
      <p className="group-note">Anyone who accepts can add expenses and be split with.</p>
    </section>
  )
}

function InviteRow({ trip, admin }) {
  const [state, setState] = useState('')
  const link = (code) => `${window.location.origin}${import.meta.env.BASE_URL}#/${trip.id}/expenses?invite=${code}`
  const copy = async () => {
    try {
      const code = await api.inviteCode(trip.id)
      const url = link(code)
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `${trip.title} expenses`, url })
      } else {
        await navigator.clipboard.writeText(url)
        setState('Copied')
        setTimeout(() => setState(''), 1800)
      }
    } catch (e) {
      if (e?.name !== 'AbortError') setState('Could not copy')
    }
  }
  const rotate = async () => {
    if (!window.confirm('Make a new invite link? The old link will stop working.')) return
    try {
      const code = await api.rotateInvite(trip.id)
      await navigator.clipboard.writeText(link(code))
      setState('New link copied')
      setTimeout(() => setState(''), 1800)
    } catch (e) {
      setState(e.message)
    }
  }
  return (
    <section className="group-wrap">
      <h2 className="group-label">Invite</h2>
      <div className="group">
        <button type="button" className="row xp-row" onClick={copy}>
          <span className="row-icon" style={{ background: '#007aff' }} aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round">
              <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
            </svg>
          </span>
          <span className="row-main">{state || 'Copy invite link'}</span>
          <Chevron />
        </button>
        {admin && (
          <button type="button" className="row xp-row" onClick={rotate}>
            <span className="row-main xp-muted">Make a new link</span>
          </button>
        )}
      </div>
      <p className="group-note">Friends open the link, sign in with Google, and pick their name.</p>
    </section>
  )
}

// Admin: see who has joined, link someone whose Google name didn't match, or unlink a wrong match.
function People({ trip, members, me, reload }) {
  const [people, setPeople] = useState([])
  const [pick, setPick] = useState({})
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (open) api.peopleFor(trip.id).then(setPeople).catch((e) => setError(e.message))
  }, [open, trip.id, members])
  return (
    <section className="group-wrap">
      <h2 className="group-label">People</h2>
      <details className="group xp-people" onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="row">
          <span className="row-main">Manage who’s linked</span>
          <Chevron />
        </summary>
        {members.map((m) => (
          <div className="xp-person" key={m.member_id}>
            <Avatar person={person(m)} />
            <span className="xp-person-main">
              <strong>{m.name}</strong>
              <span className="row-sub">{m.user_id ? (m.member_id === me.member_id ? 'You' : 'Joined') : 'Not joined yet'}</span>
            </span>
            {m.user_id && m.member_id !== me.member_id ? (
              <button
                type="button"
                className="xp-mini xp-mini--ghost"
                onClick={async () => {
                  if (!window.confirm(`Unlink ${m.name}’s Google account from this trip?`)) return
                  try {
                    await api.unlink(trip.id, m.member_id)
                    await reload()
                  } catch (e) {
                    setError(e.message)
                  }
                }}
              >
                Unlink
              </button>
            ) : null}
            {!m.user_id && people.length > 0 && (
              <div className="xp-email">
                <select value={pick[m.member_id] || ''} onChange={(e) => setPick({ ...pick, [m.member_id]: e.target.value })} aria-label={`Account for ${m.name}`}>
                  <option value="">Pick who signed in…</option>
                  {people.map((p) => (
                    <option key={p.user_id} value={p.user_id}>
                      {p.full_name || 'No name'} · {p.email}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="xp-mini"
                  disabled={!pick[m.member_id]}
                  onClick={async () => {
                    try {
                      await api.adminLink(trip.id, m.member_id, pick[m.member_id])
                      await reload()
                    } catch (e) {
                      setError(e.message)
                    }
                  }}
                >
                  Link
                </button>
              </div>
            )}
          </div>
        ))}
        {error && <p className="xf-error" style={{ margin: '8px 16px' }}>{error}</p>}
        <p className="group-note xp-people-note">
          People join automatically when their Google name matches. If someone’s name is different, have them sign in once, then link them here.
        </p>
      </details>
    </section>
  )
}
