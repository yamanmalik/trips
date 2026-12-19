import { useEffect, useMemo, useState } from 'react'
import { Avatar } from '../components/Avatar.jsx'
import {
  CURRENCIES, computeShares, convertMinor, currencyDigits, formatMoney, minorToInput, parseAmount, rateToBase,
} from './money.js'
import { CATEGORIES, Seg, Sheet, todayIso } from './ui.jsx'

const SPLITS = [
  { value: 'equal', label: 'Equally' },
  { value: 'exact', label: 'Amounts' },
  { value: 'percent', label: 'Percent' },
  { value: 'shares', label: 'Shares' },
]

export function CurrencySelect({ value, onChange, preferred = [], id }) {
  const rest = CURRENCIES.filter((c) => !preferred.includes(c))
  return (
    <select id={id} className="xf-cur" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Currency">
      <optgroup label="This trip">
        {preferred.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </optgroup>
      <optgroup label="All currencies">
        {rest.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </optgroup>
    </select>
  )
}

// The exchange rate line under the amount. Fills from live rates, editable.
function RateField({ currency, base, rates, rate, setRate }) {
  const live = rateToBase(rates, currency, base)
  useEffect(() => {
    if (currency === base) setRate('1')
    else if (live && !rate) setRate(String(Number(live.toPrecision(6))))
  }, [currency, base, live]) // eslint-disable-line react-hooks/exhaustive-deps
  if (currency === base) return null
  return (
    <label className="xf-rate">
      <span>1 {currency} =</span>
      <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ''))} aria-label={`${base} per ${currency}`} />
      <span>{base}</span>
      {!live && <em>Live rates unavailable, enter a rate</em>}
    </label>
  )
}

function initialSplit(expense, members) {
  const ids = members.map((m) => m.member_id)
  const included = Object.fromEntries(ids.map((id) => [id, !expense]))
  const values = Object.fromEntries(ids.map((id) => [id, '']))
  if (expense) {
    for (const s of expense.shares) {
      included[s.member_id] = true
      if (expense.split_type === 'exact') values[s.member_id] = minorToInput(s.amount_minor, expense.currency)
      else if (s.weight != null) values[s.member_id] = String(Number(s.weight))
    }
  }
  return { included, values }
}

export default function ExpenseSheet({ trip, group, members, me, rates, expense, onClose, onSave, onDelete }) {
  const base = group.base_currency
  const preferred = trip.currencies?.length ? trip.currencies : [base]
  const [description, setDescription] = useState(expense?.description || '')
  const [currency, setCurrency] = useState(expense?.currency || preferred[0])
  const [amount, setAmount] = useState(expense ? minorToInput(expense.amount_minor, expense.currency) : '')
  const [rate, setRate] = useState(expense ? String(expense.fx_rate) : '')
  const [paidBy, setPaidBy] = useState(expense?.paid_by || me.member_id)
  const [spentOn, setSpentOn] = useState(expense?.spent_on || todayIso())
  const [category, setCategory] = useState(expense?.category || 'general')
  const [notes, setNotes] = useState(expense?.notes || '')
  const [type, setType] = useState(expense?.split_type || 'equal')
  const init = useMemo(() => initialSplit(expense, members), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [included, setIncluded] = useState(init.included)
  const [values, setValues] = useState(init.values)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const changeCurrency = (c) => {
    setCurrency(c)
    setRate('')
  }

  const total = parseAmount(amount, currency)
  const chosen = members.filter((m) => included[m.member_id])
  const entries = chosen.map((m) => {
    const raw = values[m.member_id]
    const value = type === 'exact' ? parseAmount(raw || '0', currency) ?? NaN : Number(raw === '' ? (type === 'shares' ? 1 : 0) : raw)
    return { id: m.member_id, value }
  })
  const badInput = entries.some((e) => Number.isNaN(e.value))
  const result = total && !badInput ? computeShares(total, type, entries) : null
  const shareOf = Object.fromEntries((result?.shares || []).map((s) => [s.member_id, s.amount_minor]))
  const fx = Number(rate)
  const rateOk = currency === base || (fx > 0 && Number.isFinite(fx))

  let hint = ''
  if (!total) hint = ''
  else if (badInput) hint = 'Check the amounts'
  else if (result?.error === 'mismatch')
    hint = result.diff > 0 ? `${formatMoney(result.diff, currency)} left to assign` : `${formatMoney(-result.diff, currency)} too much`
  else if (result?.error === 'percent') hint = result.diff > 0 ? `${+result.diff.toFixed(2)}% left` : `${+(-result.diff).toFixed(2)}% too much`
  else if (result?.error) hint = result.error
  else if (type === 'equal' && chosen.length) hint = `${formatMoney(Math.floor(total / chosen.length), currency)} each`

  const canSave = description.trim() && total && result?.shares && rateOk

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      await onSave({
        id: expense?.id,
        trip_id: trip.id,
        kind: 'expense',
        description: description.trim(),
        category,
        currency,
        amount_minor: total,
        fx_rate: currency === base ? 1 : fx,
        split_type: type,
        paid_by: paidBy,
        spent_on: spentOn,
        notes: notes.trim(),
        shares: result.shares,
      })
    } catch (e) {
      setError(e.message)
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(`Delete “${expense.description}”? This can't be undone.`)) return
    setSaving(true)
    try {
      await onDelete(expense.id)
    } catch (e) {
      setError(e.message)
      setSaving(false)
    }
  }

  return (
    <Sheet title={expense ? 'Edit expense' : 'Add expense'} onClose={onClose} onSubmit={save} submitting={saving} canSubmit={!!canSave}>
      <div className="xf-group">
        <input
          className="xf-desc"
          data-autofocus
          placeholder="What was it for?"
          value={description}
          maxLength={120}
          onChange={(e) => setDescription(e.target.value)}
          aria-label="Description"
        />
        <div className="xf-amount">
          <CurrencySelect value={currency} onChange={changeCurrency} preferred={preferred} />
          <input
            inputMode={currencyDigits(currency) ? 'decimal' : 'numeric'}
            placeholder={currencyDigits(currency) ? '0.00' : '0'}
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
            aria-label="Amount"
          />
        </div>
        <RateField currency={currency} base={base} rates={rates} rate={rate} setRate={setRate} />
        {total && currency !== base && rateOk ? (
          <p className="xf-conv">≈ {formatMoney(convertMinor(total, currency, base, fx), base)}</p>
        ) : null}
      </div>

      <div className="xf-chips" role="radiogroup" aria-label="Category">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={category === c.id} onClick={() => setCategory(c.id)}>
            <span aria-hidden="true">{c.icon}</span> {c.label}
          </button>
        ))}
      </div>

      <div className="xf-group">
        <label className="xf-row">
          <span>Paid by</span>
          <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {members.map((m) => (
              <option key={m.member_id} value={m.member_id}>
                {m.member_id === me.member_id ? 'You' : m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="xf-row">
          <span>Date</span>
          <input type="date" value={spentOn} onChange={(e) => setSpentOn(e.target.value)} required />
        </label>
      </div>

      <h3 className="xf-label">Split</h3>
      <Seg value={type} options={SPLITS} onChange={setType} label="How to split" />
      <div className="xf-group">
        {members.map((m) => {
          const on = !!included[m.member_id]
          return (
            <div className={`xf-person ${on ? '' : 'is-off'}`} key={m.member_id}>
              <label className="xf-person-main">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) => setIncluded({ ...included, [m.member_id]: e.target.checked })}
                  aria-label={`Include ${m.name}`}
                />
                <Avatar person={{ id: m.member_id, name: m.name, initials: m.initials }} size="sm" />
                <span className="xf-person-name">{m.member_id === me.member_id ? 'You' : m.name.split(' ')[0]}</span>
              </label>
              {on && type !== 'equal' && (
                <span className="xf-person-input">
                  <input
                    inputMode="decimal"
                    placeholder={type === 'shares' ? '1' : type === 'percent' ? '0' : '0.00'}
                    value={values[m.member_id]}
                    onChange={(e) => setValues({ ...values, [m.member_id]: e.target.value.replace(/[^\d.]/g, '') })}
                    aria-label={`${m.name} ${type}`}
                  />
                  <span className="xf-unit">{type === 'percent' ? '%' : type === 'shares' ? '×' : currency}</span>
                </span>
              )}
              <span className="xf-person-amt">{on && shareOf[m.member_id] != null ? formatMoney(shareOf[m.member_id], currency) : ''}</span>
            </div>
          )
        })}
      </div>
      {hint && <p className={`xf-hint ${result?.shares ? '' : 'is-warn'}`}>{hint}</p>}

      <div className="xf-group">
        <textarea placeholder="Notes (optional)" value={notes} maxLength={500} rows={2} onChange={(e) => setNotes(e.target.value)} aria-label="Notes" />
      </div>

      {error && <p className="xf-error" role="alert">{error}</p>}
      {expense && (
        <button type="button" className="xf-delete" onClick={remove} disabled={saving}>
          Delete expense
        </button>
      )}
    </Sheet>
  )
}

// Record a payment between two people (a settle-up).
export function PaymentSheet({ trip, group, members, me, rates, payment, suggestion, onClose, onSave, onDelete }) {
  const base = group.base_currency
  const preferred = [...new Set([base, ...(trip.currencies || [])])]
  const [from, setFrom] = useState(payment?.paid_by || suggestion?.from || me.member_id)
  const [to, setTo] = useState(payment?.shares[0]?.member_id || suggestion?.to || members.find((m) => m.member_id !== me.member_id)?.member_id)
  const [currency, setCurrency] = useState(payment?.currency || base)
  const [amount, setAmount] = useState(
    payment ? minorToInput(payment.amount_minor, payment.currency) : suggestion ? minorToInput(suggestion.amount, base) : '',
  )
  const [rate, setRate] = useState(payment ? String(payment.fx_rate) : '')
  const [spentOn, setSpentOn] = useState(payment?.spent_on || todayIso())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const nameOf = (id) => (id === me.member_id ? 'You' : members.find((m) => m.member_id === id)?.name || id)

  const changeCurrency = (c) => {
    setCurrency(c)
    setRate('')
    // Keep a suggested settle-up exact: convert the suggestion into the new currency.
    if (suggestion && !payment) {
      const live = rateToBase(rates, c, base)
      if (c === base) setAmount(minorToInput(suggestion.amount, base))
      else if (live) setAmount(minorToInput(convertMinor(suggestion.amount, base, c, 1 / live), c))
    }
  }

  const total = parseAmount(amount, currency)
  const fx = Number(rate)
  const rateOk = currency === base || fx > 0
  // When settling a suggestion in another currency, use the rate that makes it
  // land on exactly the suggested amount, so nobody is left owing a cent.
  let fxToSave = currency === base ? 1 : fx
  if (suggestion && !payment && currency !== base && total) {
    const exact = (suggestion.amount / total) * 10 ** (currencyDigits(currency) - currencyDigits(base))
    if (Math.abs(exact - fx) / fx < 0.02) fxToSave = Number(exact.toPrecision(12))
  }
  const canSave = total && from && to && from !== to && rateOk

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      await onSave({
        id: payment?.id,
        trip_id: trip.id,
        kind: 'payment',
        description: 'Payment',
        category: 'general',
        currency,
        amount_minor: total,
        fx_rate: fxToSave,
        split_type: 'exact',
        paid_by: from,
        spent_on: spentOn,
        notes: '',
        shares: [{ member_id: to, amount_minor: total, weight: null }],
      })
    } catch (e) {
      setError(e.message)
      setSaving(false)
    }
  }

  return (
    <Sheet title={payment ? 'Edit payment' : 'Record a payment'} onClose={onClose} onSubmit={save} submitting={saving} canSubmit={!!canSave}>
      <div className="xpay-who">
        <PersonPick label="From" value={from} onChange={setFrom} members={members} me={me} />
        <span className="xpay-arrow" aria-hidden="true">→</span>
        <PersonPick label="To" value={to} onChange={setTo} members={members} me={me} />
      </div>
      <p className="xpay-line">
        {nameOf(from)} paid {nameOf(to) === 'You' ? 'you' : nameOf(to)}
      </p>
      <div className="xf-group">
        <div className="xf-amount">
          <CurrencySelect value={currency} onChange={changeCurrency} preferred={preferred} />
          <input data-autofocus inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} aria-label="Amount" />
        </div>
        <RateField currency={currency} base={base} rates={rates} rate={rate} setRate={setRate} />
        <label className="xf-row">
          <span>Date</span>
          <input type="date" value={spentOn} onChange={(e) => setSpentOn(e.target.value)} required />
        </label>
      </div>
      {from === to && <p className="xf-hint is-warn">Pick two different people</p>}
      <p className="xf-note">This only records the payment here. Send the money however you like (Interac, Zelle, cash).</p>
      {error && <p className="xf-error" role="alert">{error}</p>}
      {payment && (
        <button
          type="button"
          className="xf-delete"
          disabled={saving}
          onClick={async () => {
            if (!window.confirm('Delete this payment?')) return
            setSaving(true)
            try {
              await onDelete(payment.id)
            } catch (e) {
              setError(e.message)
              setSaving(false)
            }
          }}
        >
          Delete payment
        </button>
      )}
    </Sheet>
  )
}

function PersonPick({ label, value, onChange, members, me }) {
  const p = members.find((m) => m.member_id === value)
  return (
    <label className="xpay-person">
      {p && <Avatar person={{ id: p.member_id, name: p.name, initials: p.initials }} size="lg" />}
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {members.map((m) => (
          <option key={m.member_id} value={m.member_id}>
            {m.member_id === me.member_id ? 'You' : m.name.split(' ')[0]}
          </option>
        ))}
      </select>
    </label>
  )
}
