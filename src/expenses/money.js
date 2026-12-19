// Money math for trip expenses. All amounts are integers in minor units
// (cents, pence, fen; yen has none), so splits always add up exactly.

// Currencies the free Frankfurter (ECB) rates API covers, plus the ones we use most first.
export const CURRENCIES = [
  'USD', 'CAD', 'GBP', 'EUR', 'CNY', 'HKD', 'JPY', 'AUD', 'CHF', 'SGD', 'KRW', 'INR', 'MXN',
  'NZD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'TRY', 'THB', 'MYR', 'IDR', 'PHP', 'ZAR',
  'BRL', 'ILS', 'ISK', 'RON',
]

const digitsCache = new Map()
export function currencyDigits(code) {
  if (!digitsCache.has(code)) {
    let d = 2
    try {
      d = new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits
    } catch {
      /* unknown code: assume 2 */
    }
    digitsCache.set(code, d)
  }
  return digitsCache.get(code)
}

// '12.5' -> 1250 (USD), '1,200' -> 1200 (JPY). Returns null for anything that isn't a clean amount.
export function parseAmount(input, currency) {
  const s = String(input ?? '').replace(/[\s,]/g, '')
  const digits = currencyDigits(currency)
  const re = digits > 0 ? new RegExp(`^(\\d+)(?:\\.(\\d{0,${digits}}))?$`) : /^(\d+)$/
  const m = s.match(re)
  if (!m) return null
  const whole = m[1]
  const frac = (m[2] || '').padEnd(digits, '0')
  const n = Number(whole + frac)
  return Number.isSafeInteger(n) ? n : null
}

// 1250 -> '12.50' (plain, for inputs)
export function minorToInput(minor, currency) {
  const d = currencyDigits(currency)
  if (d === 0) return String(minor)
  const sign = minor < 0 ? '-' : ''
  const s = String(Math.abs(minor)).padStart(d + 1, '0')
  return `${sign}${s.slice(0, -d)}.${s.slice(-d)}`
}

// 1250 -> '$12.50', 'CA$12.50', '£12.50'
export function formatMoney(minor, currency, { signed = false } = {}) {
  const d = currencyDigits(currency)
  const value = Number(minorToInput(Math.abs(minor), currency))
  const text = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  }).format(value)
  if (minor < 0) return '−' + text
  if (signed && minor > 0) return '+' + text
  return text
}

// Split `total` in proportion to integer-ish weights with the largest remainder
// method, so the parts always add up to exactly `total`. Ties go to the earlier
// entry, which keeps results stable. Returns parts in the same order as weights.
export function allocate(total, weights) {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error('Total must be a whole number of minor units')
  if (!weights.length) throw new Error('Nobody to split with')
  // Weights may be decimals (33.33%): scale to integers.
  const scaled = weights.map((w) => {
    if (!(w >= 0) || !Number.isFinite(w)) throw new Error('Weights must be zero or more')
    return BigInt(Math.round(w * 10000))
  })
  const sum = scaled.reduce((a, b) => a + b, 0n)
  if (sum === 0n) throw new Error('Weights add up to zero')
  const T = BigInt(total)
  const parts = scaled.map((w) => (T * w) / sum)
  const rema = scaled.map((w, i) => ({ i, r: (T * w) % sum }))
  let left = T - parts.reduce((a, b) => a + b, 0n)
  rema.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1))
  for (let k = 0; left > 0n; k++, left--) parts[rema[k].i] += 1n
  return parts.map(Number)
}

// Build the shares for an expense. `entries` is [{ id, value }] for the people
// included; `value` is ignored for 'equal', minor units for 'exact', a percent
// for 'percent' and a share count for 'shares'.
// Returns { shares: [{ member_id, amount_minor, weight }], error }.
export function computeShares(total, type, entries) {
  try {
    if (!entries.length) return { error: 'Pick at least one person' }
    if (!(total > 0)) return { error: 'Enter an amount' }
    if (type === 'equal') {
      const parts = allocate(total, entries.map(() => 1))
      return { shares: entries.map((e, i) => ({ member_id: e.id, amount_minor: parts[i], weight: null })) }
    }
    if (type === 'exact') {
      const sum = entries.reduce((a, e) => a + (e.value || 0), 0)
      if (sum !== total) return { error: 'mismatch', diff: total - sum }
      return { shares: entries.map((e) => ({ member_id: e.id, amount_minor: e.value || 0, weight: null })) }
    }
    if (type === 'percent') {
      const sum = entries.reduce((a, e) => a + (Number(e.value) || 0), 0)
      if (Math.abs(sum - 100) > 0.0001) return { error: 'percent', diff: 100 - sum }
      const parts = allocate(total, entries.map((e) => Number(e.value) || 0))
      return { shares: entries.map((e, i) => ({ member_id: e.id, amount_minor: parts[i], weight: Number(e.value) || 0 })) }
    }
    if (type === 'shares') {
      const weights = entries.map((e) => Number(e.value) || 0)
      if (weights.reduce((a, b) => a + b, 0) <= 0) return { error: 'Give at least one person a share' }
      const parts = allocate(total, weights)
      return { shares: entries.map((e, i) => ({ member_id: e.id, amount_minor: parts[i], weight: weights[i] })) }
    }
    return { error: 'Unknown split type' }
  } catch (e) {
    return { error: e.message }
  }
}

// Convert minor units of `currency` into minor units of `base` with `rate`
// (1 unit of currency = rate units of base). Rounds half away from zero.
export function convertMinor(minor, currency, base, rate) {
  if (currency === base) return minor
  const shift = 10 ** (currencyDigits(base) - currencyDigits(currency))
  const v = minor * Number(rate) * shift
  return Math.sign(v) * Math.round(Math.abs(v) + 1e-9)
}

// Net balance per member in the trip's base currency. Positive: the group owes
// them. Negative: they owe the group. Each share is converted on its own and the
// payer is credited with the sum of the converted shares, so every expense nets
// to exactly zero and the balances always add up to zero.
export function computeBalances(expenses, memberIds, base) {
  const bal = Object.fromEntries(memberIds.map((id) => [id, 0]))
  const paid = Object.fromEntries(memberIds.map((id) => [id, 0]))
  const owed = Object.fromEntries(memberIds.map((id) => [id, 0]))
  for (const e of expenses) {
    let credited = 0
    for (const s of e.shares) {
      const v = convertMinor(s.amount_minor, e.currency, base, e.fx_rate)
      bal[s.member_id] = (bal[s.member_id] || 0) - v
      if (e.kind !== 'payment') owed[s.member_id] = (owed[s.member_id] || 0) + v
      credited += v
    }
    bal[e.paid_by] = (bal[e.paid_by] || 0) + credited
    if (e.kind !== 'payment') paid[e.paid_by] = (paid[e.paid_by] || 0) + credited
  }
  return { balances: bal, paid, owed }
}

// Fewest payments that settle everyone: repeatedly match the biggest debtor
// with the biggest creditor. Gives at most n-1 payments.
export function simplifyDebts(balances) {
  const debtors = []
  const creditors = []
  for (const [id, v] of Object.entries(balances)) {
    if (v < 0) debtors.push({ id, v: -v })
    else if (v > 0) creditors.push({ id, v })
  }
  const byAmount = (a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)
  const out = []
  while (debtors.length && creditors.length) {
    debtors.sort(byAmount)
    creditors.sort(byAmount)
    const d = debtors[0]
    const c = creditors[0]
    const amount = Math.min(d.v, c.v)
    out.push({ from: d.id, to: c.id, amount })
    d.v -= amount
    c.v -= amount
    if (d.v === 0) debtors.shift()
    if (c.v === 0) creditors.shift()
  }
  return out
}

// ---------------------------------------------------------------- exchange rates
// Frankfurter: free, no API key, European Central Bank reference rates.

const RATES_URL = 'https://api.frankfurter.dev/v1/latest'
const TTL = 6 * 3600 * 1000

export async function fetchRates(base, { fetchImpl = globalThis.fetch, storage = globalThis.localStorage } = {}) {
  const key = `fx:${base}`
  try {
    const hit = JSON.parse(storage?.getItem(key) || 'null')
    if (hit && Date.now() - hit.at < TTL) return hit.rates
  } catch {
    /* ignore bad cache */
  }
  const res = await fetchImpl(`${RATES_URL}?base=${encodeURIComponent(base)}`)
  if (!res.ok) throw new Error('Could not load exchange rates')
  const data = await res.json()
  const rates = { ...data.rates, [base]: 1 }
  try {
    storage?.setItem(key, JSON.stringify({ at: Date.now(), rates }))
  } catch {
    /* storage full or blocked */
  }
  return rates
}

// Rate to convert 1 `from` into `base`, given rates quoted per 1 base.
export function rateToBase(rates, from, base) {
  if (from === base) return 1
  const r = rates?.[from]
  if (!r) return null
  return Number((1 / r).toPrecision(10))
}
