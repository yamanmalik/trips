import { lazy, Suspense, useEffect, useState } from 'react'
import { countries } from '../data/countries.js'
import { Seg } from '../expenses/ui.jsx'

// The airport list is big, so the Flights view loads only when it is opened.
const FlightsView = lazy(() => import('../flights/FlightsView.jsx'))
const TAB_KEY = 'travelmap:tab'

// UN member counts per continent, so "5 of 44" reads like the real world (195 in all).
const TOTAL = { Africa: 54, Asia: 48, Europe: 44, 'North America': 23, 'South America': 12, Oceania: 14 }
const WORLD = 195
const contOf = Object.fromEntries(countries.map(([c, , k]) => [c, k]))

export default function TravelMap({ visited = [], home, headClass = 'prof-sec' }) {
  const [map, setMap] = useState(null)
  const [tab, setTab] = useState(() => (sessionStorage.getItem(TAB_KEY) === 'flights' ? 'flights' : 'countries'))
  const pick = (t) => {
    setTab(t)
    sessionStorage.setItem(TAB_KEY, t)
  }
  useEffect(() => {
    import('../data/worldMap.js').then(setMap)
  }, [])
  return (
    <>
      <p className={headClass}>Your travel map</p>
      <Seg
        label="Travel map view"
        value={tab}
        onChange={pick}
        options={[
          { value: 'countries', label: 'Countries' },
          { value: 'flights', label: 'Flights' },
        ]}
      />
      {tab === 'flights' ? (
        <Suspense fallback={<div className="wmap wmap-loading" />}>
          <FlightsView map={map} />
        </Suspense>
      ) : (
        <CountriesView map={map} visited={visited} home={home} />
      )}
    </>
  )
}

function CountriesView({ map, visited, home }) {
  const been = new Set(visited)
  const pct = Math.min(100, (visited.length / WORLD) * 100)
  const byCont = {}
  for (const c of visited) {
    const k = contOf[c]
    if (k && TOTAL[k]) byCont[k] = (byCont[k] || 0) + 1
  }
  const chips = Object.entries(byCont).sort((a, b) => b[1] - a[1])
  const top = chips.slice().sort((a, b) => b[1] / TOTAL[b[0]] - a[1] / TOTAL[a[0]] || b[1] - a[1])[0]
  const fill = (c) => (c === home ? '#f4d38a' : been.has(c) ? '#e9b44c' : '#232836')
  return (
    <>
      <div className="wmap">
        <div className="wmap-map">
          {map ? (
            <svg viewBox={`0 30 ${map.W} ${map.H - 60}`} role="img" aria-label={`World map with ${visited.length} countries filled in`}>
              {map.shapes.map(([c, d], i) => (
                <path key={i} d={d} fill={fill(c)} stroke={been.has(c) || c === home ? '#11141b' : '#323848'} strokeWidth="0.7" />
              ))}
              {Object.entries(map.dots)
                .filter(([c]) => been.has(c) || c === home)
                .map(([c, [x, y]]) => (
                  <circle key={c} cx={x} cy={y} r="4.5" fill={fill(c)} stroke="#11141b" strokeWidth="1.5" />
                ))}
            </svg>
          ) : null}
        </div>
        <div className="wmap-legend">
          <span>
            <i style={{ background: '#e9b44c' }} />
            Been there
          </span>
          {home ? (
            <span>
              <i style={{ background: '#f4d38a' }} />
              Home
            </span>
          ) : null}
          <span>
            <i className="wmap-not" />
            Not yet
          </span>
        </div>
      </div>
      <div className="wmap-stats">
        <p className="wmap-big">
          You’ve been to <b>{visited.length}</b> {visited.length === 1 ? 'country' : 'countries'}
        </p>
        <p className="wmap-sub">{pct.toFixed(1)}% of the world explored</p>
        <div className="wmap-bar">
          <i style={{ width: `${Math.max(pct, visited.length ? 1.5 : 0)}%` }} />
        </div>
        {chips.length ? (
          <div className="wmap-chips">
            {chips.map(([k, n]) => (
              <span key={k}>
                {k}
                <b>{n}</b>
              </span>
            ))}
          </div>
        ) : null}
        {top ? (
          <a className="wmap-top" href="#/countries">
            <span>
              Most explored
              <b>{top[0]}</b>
            </span>
            <span className="wmap-top-n">
              {top[1]} of {TOTAL[top[0]]}
              <small>countries</small>
            </span>
          </a>
        ) : (
          <a className="wmap-top" href="#/countries">
            <span>
              Start your map
              <b>Add countries you’ve been to</b>
            </span>
            <span className="wmap-top-n">›</span>
          </a>
        )}
      </div>
    </>
  )
}
