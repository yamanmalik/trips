import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spreadNights, nightsProblem, tripDays, cityForDays, rangeLabel, sortEntries, isPastTrip } from '../src/itineraries/plan.js'
import { citiesIn, airportsFor } from '../src/itineraries/places.js'

test('nights: at least one per city and they add up', () => {
  assert.deepEqual(spreadNights(3, 12), [4, 4, 4])
  assert.deepEqual(spreadNights(3, 7), [3, 2, 2])
  assert.deepEqual(spreadNights(3, 2), [1, 1, 1])
  const s = (n) => n.map((nights) => ({ city: 'X', nights }))
  assert.equal(nightsProblem(s([3, 3]), '2027-05-14', '2027-05-20'), null)
  assert.match(nightsProblem(s([6, 0]), '2027-05-14', '2027-05-20'), /at least 1 night/)
  assert.match(nightsProblem(s([1, 1, 1]), '2027-05-14', '2027-05-16'), /3 cities need at least 3 nights/)
  assert.match(nightsProblem(s([2, 2]), '2027-05-14', '2027-05-20'), /2 more nights/)
})

test('days map to cities, last day is the last city', () => {
  const t = { start_date: '2027-05-14', end_date: '2027-05-17', stops: [{ city: 'Beijing', nights: 2 }, { city: 'Chongqing', nights: 1 }] }
  assert.deepEqual(tripDays(t.start_date, t.end_date), ['2027-05-14', '2027-05-15', '2027-05-16', '2027-05-17'])
  assert.deepEqual(cityForDays(t), { '2027-05-14': 'Beijing', '2027-05-15': 'Beijing', '2027-05-16': 'Chongqing', '2027-05-17': 'Chongqing' })
  assert.equal(rangeLabel('2027-05-14', '2027-05-26'), 'May 14–26, 2027')
  assert.equal(rangeLabel('2026-12-28', '2027-01-03'), 'Dec 28, 2026–Jan 3, 2027')
  assert.equal(isPastTrip({ end_date: '2025-08-18' }, new Date(2026, 11, 21)), true)
})

test('city and airport suggestions come from the airport list', () => {
  const cn = citiesIn('CN')
  assert.ok(cn.includes('Beijing') && cn.includes('Shanghai'))
  assert.ok(cn.indexOf('Beijing') < 40)
  assert.ok(airportsFor('CN', 'Beijing').some((a) => a[0] === 'PEK'))
})

test('entries sort by time, then the usual time of day', () => {
  const e = sortEntries([
    { id: 1, kind: 'dinner' }, { id: 2, kind: 'sunrise' }, { id: 3, kind: 'lunch', at: '12:30' }, { id: 4, kind: 'breakfast' },
  ])
  assert.deepEqual(e.map((x) => x.id), [2, 4, 3, 1])
})
