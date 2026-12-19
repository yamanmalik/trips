import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  allocate, computeShares, computeBalances, simplifyDebts, parseAmount, minorToInput,
  formatMoney, convertMinor, currencyDigits, rateToBase, fetchRates,
} from '../src/expenses/money.js'

const sum = (a) => a.reduce((x, y) => x + y, 0)

test('currency digits', () => {
  assert.equal(currencyDigits('USD'), 2)
  assert.equal(currencyDigits('JPY'), 0)
  assert.equal(currencyDigits('KRW'), 0)
  assert.equal(currencyDigits('CNY'), 2)
})

test('parseAmount uses exact string math', () => {
  assert.equal(parseAmount('12.5', 'USD'), 1250)
  assert.equal(parseAmount('0.1', 'USD'), 10)
  assert.equal(parseAmount('1,234.56', 'GBP'), 123456)
  assert.equal(parseAmount('1200', 'JPY'), 1200)
  assert.equal(parseAmount('12.', 'USD'), 1200)
  assert.equal(parseAmount('12.345', 'USD'), null)
  assert.equal(parseAmount('12.5', 'JPY'), null)
  assert.equal(parseAmount('-5', 'USD'), null)
  assert.equal(parseAmount('abc', 'USD'), null)
  assert.equal(parseAmount('', 'USD'), null)
})

test('minorToInput and formatMoney', () => {
  assert.equal(minorToInput(5, 'USD'), '0.05')
  assert.equal(minorToInput(123456, 'EUR'), '1234.56')
  assert.equal(minorToInput(500, 'JPY'), '500')
  assert.equal(formatMoney(123456, 'USD'), '$1,234.56')
  assert.equal(formatMoney(-250, 'GBP'), '−£2.50')
  assert.equal(formatMoney(250, 'EUR', { signed: true }), '+€2.50')
  assert.equal(formatMoney(1500, 'JPY'), '¥1,500')
})

test('allocate always adds up and spreads the remainder', () => {
  assert.deepEqual(allocate(1000, [1, 1, 1]), [334, 333, 333])
  assert.deepEqual(allocate(100, [1, 1, 1, 1, 1, 1]), [17, 17, 17, 17, 16, 16])
  assert.deepEqual(allocate(1, [1, 1, 1]), [1, 0, 0])
  assert.deepEqual(allocate(0, [1, 2]), [0, 0])
  assert.deepEqual(allocate(1000, [2, 1, 1]), [500, 250, 250])
  for (let i = 0; i < 2000; i++) {
    const n = 1 + Math.floor(Math.random() * 9)
    const total = Math.floor(Math.random() * 10_000_000)
    const w = Array.from({ length: n }, () => Math.round(Math.random() * 1000) / 10)
    if (sum(w) === 0) continue
    const parts = allocate(total, w)
    assert.equal(sum(parts), total)
    parts.forEach((p, k) => {
      const exact = (total * w[k]) / sum(w)
      assert.ok(Math.abs(p - exact) < 1.0001, `part ${p} vs ${exact}`)
    })
  }
  assert.throws(() => allocate(100, []))
  assert.throws(() => allocate(100, [0, 0]))
  assert.throws(() => allocate(1.5, [1]))
})

test('computeShares for each split type', () => {
  const people = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  assert.deepEqual(computeShares(1000, 'equal', people).shares.map((s) => s.amount_minor), [334, 333, 333])

  const exact = computeShares(1000, 'exact', [{ id: 'a', value: 600 }, { id: 'b', value: 400 }])
  assert.deepEqual(exact.shares.map((s) => s.amount_minor), [600, 400])
  assert.deepEqual(computeShares(1000, 'exact', [{ id: 'a', value: 600 }]), { error: 'mismatch', diff: 400 })

  const pct = computeShares(1000, 'percent', [{ id: 'a', value: 33.33 }, { id: 'b', value: 33.33 }, { id: 'c', value: 33.34 }])
  assert.equal(sum(pct.shares.map((s) => s.amount_minor)), 1000)
  assert.equal(computeShares(1000, 'percent', [{ id: 'a', value: 50 }, { id: 'b', value: 40 }]).error, 'percent')

  const sh = computeShares(1000, 'shares', [{ id: 'a', value: 2 }, { id: 'b', value: 1 }, { id: 'c', value: 1 }])
  assert.deepEqual(sh.shares.map((s) => s.amount_minor), [500, 250, 250])
  assert.deepEqual(sh.shares.map((s) => s.weight), [2, 1, 1])

  assert.ok(computeShares(1000, 'equal', []).error)
  assert.ok(computeShares(0, 'equal', people).error)
})

test('convertMinor across currencies with different decimals', () => {
  assert.equal(convertMinor(1000, 'USD', 'USD', 1), 1000)
  assert.equal(convertMinor(1000, 'GBP', 'USD', 1.28), 1280)
  assert.equal(convertMinor(1000, 'JPY', 'USD', 0.0062), 620) // ¥1000 -> $6.20
  assert.equal(convertMinor(620, 'USD', 'JPY', 161.29), 1000) // $6.20 -> ¥1000
  assert.equal(convertMinor(5, 'USD', 'USD', 1), 5)
  assert.equal(convertMinor(1, 'CNY', 'USD', 0.145), 0) // rounds 0.145 cents
  assert.equal(convertMinor(10, 'CNY', 'USD', 0.15), 2) // 1.5 -> 2
})

test('balances always net to zero, mixed currencies and payments', () => {
  const ids = ['yaman', 'abeer', 'mohib']
  const expenses = [
    { kind: 'expense', currency: 'GBP', fx_rate: 1.2799, paid_by: 'yaman',
      shares: [{ member_id: 'yaman', amount_minor: 3334 }, { member_id: 'abeer', amount_minor: 3333 }, { member_id: 'mohib', amount_minor: 3333 }] },
    { kind: 'expense', currency: 'EUR', fx_rate: 1.0703, paid_by: 'abeer',
      shares: [{ member_id: 'yaman', amount_minor: 4501 }, { member_id: 'abeer', amount_minor: 4500 }] },
    { kind: 'expense', currency: 'JPY', fx_rate: 0.00619, paid_by: 'mohib',
      shares: [{ member_id: 'mohib', amount_minor: 3001 }, { member_id: 'abeer', amount_minor: 3000 }] },
    { kind: 'payment', currency: 'USD', fx_rate: 1, paid_by: 'mohib', shares: [{ member_id: 'yaman', amount_minor: 1000 }] },
  ]
  const { balances, paid, owed } = computeBalances(expenses, ids, 'USD')
  assert.equal(sum(Object.values(balances)), 0)
  assert.equal(sum(Object.values(paid)), sum(Object.values(owed)))
  // GBP 100 at 1.2799: yaman pays $127.99, keeps his own $42.67 share
  assert.equal(convertMinor(3334, 'GBP', 'USD', 1.2799), 4267)
})

test('simplifyDebts settles everyone in at most n-1 payments', () => {
  assert.deepEqual(simplifyDebts({ a: 0, b: 0 }), [])
  assert.deepEqual(simplifyDebts({ a: 100, b: -100 }), [{ from: 'b', to: 'a', amount: 100 }])
  // A chain a->b->c collapses to a single payment
  assert.deepEqual(simplifyDebts({ a: -50, b: 0, c: 50 }), [{ from: 'a', to: 'c', amount: 50 }])
  for (let i = 0; i < 2000; i++) {
    const n = 2 + Math.floor(Math.random() * 8)
    const vals = Array.from({ length: n - 1 }, () => Math.floor(Math.random() * 20001) - 10000)
    vals.push(-sum(vals))
    const bal = Object.fromEntries(vals.map((v, k) => ['p' + k, v]))
    const pay = simplifyDebts(bal)
    assert.ok(pay.length <= n - 1)
    const after = { ...bal }
    for (const p of pay) {
      assert.ok(p.amount > 0)
      after[p.from] += p.amount
      after[p.to] -= p.amount
    }
    assert.ok(Object.values(after).every((v) => v === 0))
  }
})

test('rates: inverse, cache, no key needed', async () => {
  const rates = { USD: 1, GBP: 0.78125, JPY: 160 }
  assert.equal(rateToBase(rates, 'GBP', 'USD'), 1.28)
  assert.equal(rateToBase(rates, 'USD', 'USD'), 1)
  assert.equal(rateToBase(rates, 'XXX', 'USD'), null)

  const store = new Map()
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  let calls = 0
  const fetchImpl = async (url) => {
    calls++
    assert.match(url, /^https:\/\/api\.frankfurter\.dev\/v1\/latest\?base=USD$/)
    return { ok: true, json: async () => ({ rates: { GBP: 0.78 } }) }
  }
  assert.deepEqual(await fetchRates('USD', { fetchImpl, storage }), { GBP: 0.78, USD: 1 })
  await fetchRates('USD', { fetchImpl, storage })
  assert.equal(calls, 1)
})
