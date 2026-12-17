import { useEffect, useState } from 'react'
import { trips } from './data/trips.js'
import Home from './pages/Home.jsx'
import TripPage from './pages/TripPage.jsx'

// Hash routing (#/china) works on any static host with no server config.
function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '')
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onChange = () => {
      setRoute(read())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export default function App() {
  const route = useRoute()
  const trip = trips.find((t) => t.id === route)
  return (
    <div className="page-fade" key={route || 'home'}>
      {trip ? <TripPage trip={trip} /> : <Home />}
    </div>
  )
}
