import { useEffect, useState } from 'react'
import { asset } from '../lib.js'
import { useAuth } from '../auth.jsx'
import { loadGroup } from '../expenses/api.js'
import { computeBalances, formatMoney, simplifyDebts } from '../expenses/money.js'
import { tripHref } from '../itineraries/expenses.js'
import { flag } from '../data/countries.js'

const first = (name = '') => name.split(' ')[0]

// What the signed-in person is owed or owes on each trip, from the same balance maths
// as the expenses page. Trips that are settled are left out.
async function myBalances(trips, userId) {
  const rows = await Promise.all(
    trips.map(async (trip) => {
      try {
        const { group, members, expenses } = await loadGroup(trip.id)
        const me = members.find((m) => m.user_id === userId)
        if (!group || !me || !expenses.length) return null
        const base = group.base_currency
        const { balances } = computeBalances(expenses, members.map((m) => m.member_id), base)
        const mine = balances[me.member_id] || 0
        if (!mine) return null
        const name = (id) => first(members.find((m) => m.member_id === id)?.name || 'Someone')
        const debts = simplifyDebts(balances)
          .filter((d) => d.from === me.member_id || d.to === me.member_id)
          .map((d) => ({ who: name(d.from === me.member_id ? d.to : d.from), amount: d.amount }))
        return { trip, base, mine, debts }
      } catch {
        return null
      }
    }),
  )
  return rows.filter(Boolean).sort((a, b) => Math.abs(b.mine) - Math.abs(a.mine))
}

function detail(r) {
  if (!r.debts.length) return r.mine > 0 ? 'You’re owed' : 'You owe'
  const [d, ...rest] = r.debts
  const more = rest.length ? ` · +${rest.length} more` : ''
  return r.mine > 0 ? `${d.who} owes you ${formatMoney(d.amount, r.base)}${more}` : `You owe ${d.who} ${formatMoney(d.amount, r.base)}${more}`
}

export default function BalanceCard({ trips, upcoming }) {
  const auth = useAuth()
  const [rows, setRows] = useState(null)
  const ids = trips.map((t) => t.id).join(',')
  useEffect(() => {
    if (!auth.user) return
    let live = true
    myBalances(trips, auth.user.id).then((r) => live && setRows(r))
    return () => {
      live = false
    }
  }, [ids, auth.user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!rows) return null

  if (!rows.length) {
    const next = upcoming[0]
    return (
      <>
        <p className="kicker kicker--muted">Your balance</p>
        <div className="bal">
          {next ? (
            <>
              <div className="bal-empty">
                <span className="bal-ic" aria-hidden="true">🧾</span>
                <span>
                  <b>Track expenses for {next.title}</b>
                  <span>You’re all square. Add the first cost and it splits automatically.</span>
                </span>
              </div>
              <a className="bal-cta" href={`${tripHref(next)}/expenses`}>
                Add an expense
              </a>
            </>
          ) : (
            <>
              <div className="bal-empty">
                <span className="bal-ic" aria-hidden="true">✈️</span>
                <span>
                  <b>Plan a new trip</b>
                  <span>Start one to track and split expenses with friends.</span>
                </span>
              </div>
              <a className="bal-cta" href="#/new">
                Create a trip
              </a>
            </>
          )}
        </div>
      </>
    )
  }

  // Each trip keeps its own currency; totals are only added up within a currency.
  const totals = {}
  for (const r of rows) totals[r.base] = (totals[r.base] || 0) + r.mine
  const [main, ...others] = Object.entries(totals).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
  const [cur, net] = main
  const mixed = rows.some((r) => r.mine > 0) && rows.some((r) => r.mine < 0)
  const tone = net > 0 ? 'owed' : net < 0 ? 'owe' : 'even'
  const label = net === 0 ? 'You’re even overall' : mixed ? (net > 0 ? 'Overall you’re owed' : 'Overall you owe') : net > 0 ? 'You’re owed in total' : 'You owe in total'
  const one = rows.length === 1 ? rows[0] : null

  return (
    <>
      <p className="kicker kicker--muted">Your balance</p>
      <div className={`bal bal--${tone}`}>
        <div className="bal-top">
          <div className="bal-lbl">
            {label}
            <span className="bal-pill">
              {rows.length} {rows.length === 1 ? 'TRIP' : 'TRIPS'}
            </span>
          </div>
          <div className="bal-amt">{formatMoney(Math.abs(net), cur)}</div>
          <div className="bal-sub">
            {one ? `On ${one.trip.title} · ${detail(one)}` : mixed ? 'After what you owe is taken off' : 'Unsettled across your trips'}
            {others.map(([c, v]) => ` · plus ${formatMoney(v, c, { signed: true })}`).join('')}
          </div>
        </div>
        {one ? (
          <a className="bal-cta bal-cta--quiet" href={`${tripHref(one.trip)}/expenses`}>
            Open {one.trip.title} expenses
          </a>
        ) : (
          <div className="bal-rows">
            {rows.map((r) => (
              <a key={r.trip.id} className="bal-row" href={`${tripHref(r.trip)}/expenses`}>
                {r.trip.made && !r.trip.thumb ? (
                  <span className="mini-flag bal-flag">{flag(r.trip.country)}</span>
                ) : (
                  <img src={r.trip.thumb || asset(r.trip.image)} alt="" loading="lazy" />
                )}
                <span className="bal-nm">
                  {r.trip.title}
                  <small>{detail(r)}</small>
                </span>
                <span className={r.mine > 0 ? 'bal-v bal-v--pos' : 'bal-v bal-v--neg'}>{formatMoney(r.mine, r.base, { signed: true })}</span>
                <span className="bal-chev" aria-hidden="true">
                  ›
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
