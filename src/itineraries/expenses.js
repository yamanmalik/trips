// A made trip in the shape the expenses screens use. Its expense group's id is the trip's own id.

// Local money for each country, where our exchange rates cover it.
const LOCAL = {
  US: 'USD', CA: 'CAD', GB: 'GBP', CN: 'CNY', HK: 'HKD', JP: 'JPY', AU: 'AUD', CH: 'CHF', LI: 'CHF', SG: 'SGD', KR: 'KRW',
  IN: 'INR', MX: 'MXN', NZ: 'NZD', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', TR: 'TRY', TH: 'THB',
  MY: 'MYR', ID: 'IDR', PH: 'PHP', ZA: 'ZAR', BR: 'BRL', IL: 'ILS', IS: 'ISK', RO: 'RON',
}
const EURO = 'AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC ME SM VA XK'.split(' ')
export const localCurrency = (country) => LOCAL[country] || (EURO.includes(country) ? 'EUR' : null)

export const tripHref = (t) => (t.made ? `#/t/${t.id}` : `#/${t.id}`)

export const asExpenseTrip = (t) => ({
  id: t.id,
  made: true,
  title: t.title,
  year: t.start_date.slice(0, 4),
  start: t.start_date,
  thumb: t.cover?.thumb || null,
  country: t.country,
  currencies: [...new Set([localCurrency(t.country), 'USD', 'CAD'].filter(Boolean))],
})

// Who a new expense can include: people who left a made trip drop out, but stay on
// expenses they're already part of.
export const splitMembers = (trip, members, item) => {
  if (!trip.made) return members
  const used = new Set(item ? [item.paid_by, ...item.shares.map((s) => s.member_id)] : [])
  return members.filter((m) => m.user_id || used.has(m.member_id))
}
