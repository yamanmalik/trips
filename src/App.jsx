import { lazy, Suspense, useEffect, useState } from 'react'
import { trips } from './data/trips.js'
import Home from './pages/Home.jsx'
import TripPage from './pages/TripPage.jsx'
import Privacy from './pages/Privacy.jsx'
import Locked from './pages/Locked.jsx'
import Leaderboard from './pages/Leaderboard.jsx'
import Onboarding from './pages/Onboarding.jsx'
import { SetPassword, PickUsername } from './pages/Login.jsx'
import Profile, { Settings, Account, Visibility } from './pages/Profile.jsx'
import UserProfile from './pages/UserProfile.jsx'
import FindFriends from './pages/FindFriends.jsx'
import { verifyFromUrl } from './accounts/api.js'
import { AuthProvider, useAuth } from './auth.jsx'
import { finishSignIn } from './expenses/api.js'
import Join, { pendingJoin } from './itineraries/Join.jsx'
import './itineraries/itin.css'

const ExpensesPage = lazy(() => import('./expenses/ExpensesPage.jsx'))
const CreateTrip = lazy(() => import('./itineraries/CreateTrip.jsx'))
const ItinPage = lazy(() => import('./itineraries/ItinPage.jsx'))
const ItinExpenses = lazy(() => import('./itineraries/ItinExpenses.jsx'))

// Hash routing (#/china, #/china/expenses?invite=...) works on any static host.
function parse() {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const [path, query = ''] = raw.split('?')
  const [id = '', view = '', sub = ''] = path.split('/')
  return { id, view, sub, params: new URLSearchParams(query), key: path }
}

function useRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const onChange = () => {
      setRoute(parse())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

function Spinner() {
  return (
    <div className="boot" role="status">
      <span className="boot-dot" />
      <span className="sr-only">Loading</span>
    </div>
  )
}

function Routes({ linkError }) {
  const route = useRoute()
  const auth = useAuth()
  const trip = trips.find((t) => t.id === route.id)
  // Back from sign-up with a trip invite link waiting: finish joining.
  useEffect(() => {
    const k = auth.status === 'ready' && route.id !== 'join' && pendingJoin()
    if (k) window.location.hash = `#/join?k=${k}`
  }, [auth.status, route.id])

  let page
  if (route.id === 'privacy') page = <Privacy />
  else if (route.id === 'leaderboard') page = <Leaderboard />
  else if (auth.recovery && auth.user) page = <SetPassword onDone={() => auth.setRecovery(false)} />
  else if (auth.needsUsername) page = <PickUsername onDone={auth.reloadProfile} />
  else if (auth.needsOnboarding) page = <Onboarding />
  else if (route.id === 'countries' && auth.user && auth.status === 'ready') page = <Onboarding edit />
  else if (route.id === 'profile' && auth.user) page = <Profile />
  else if (route.id === 'u' && route.view && auth.user) page = <UserProfile username={decodeURIComponent(route.view)} />
  else if (route.id === 'friends' && auth.user) page = <FindFriends />
  else if (route.id === 'visibility' && auth.user && auth.profile) page = <Visibility />
  else if (route.id === 'settings' && auth.user) page = <Settings />
  else if (route.id === 'account' && auth.user && auth.profile) page = <Account />
  else if (route.id === 'password' && auth.user) page = <SetPassword onDone={() => (window.location.hash = '#/settings')} />
  else if (route.id === 'join') page = <Join token={route.params.get('k')} />
  else if (route.id === 'new' && auth.user) page = <Suspense fallback={<Spinner />}><CreateTrip /></Suspense>
  else if (route.id === 't' && route.view && auth.user && auth.status === 'ready')
    page = (
      <Suspense fallback={<Spinner />}>
        {route.sub === 'expenses' ? <ItinExpenses key={route.view} id={route.view} /> : <ItinPage key={route.view} id={route.view} />}
      </Suspense>
    )
  else if (route.id === 't' && auth.user) page = <Spinner />
  else if (!trip) page = <Home />
  else if (auth.status === 'loading') page = <Spinner />
  else if (!auth.canSee(trip.id) && !(route.view === 'expenses' && route.params.get('invite')))
    page = <Locked trip={trip} />
  else if (route.view === 'expenses')
    page = (
      <Suspense fallback={<Spinner />}>
        <ExpensesPage trip={trip} invite={route.params.get('invite')} />
      </Suspense>
    )
  else page = <TripPage trip={trip} />

  return (
    <div className="page-fade" key={auth.needsUsername ? 'username' : auth.needsOnboarding ? 'onboarding' : route.key || 'home'}>
      {linkError && (
        <p className="link-error" role="alert">
          {linkError}
        </p>
      )}
      {page}
    </div>
  )
}

export default function App() {
  const [linkError, setLinkError] = useState('')
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    // From a confirm or reset email: /trips/?token_hash=...&type=email|recovery
    if (q.has('token_hash')) {
      verifyFromUrl(q)
        .catch((e) => setLinkError(e.message))
        .finally(() => window.history.replaceState(null, '', window.location.pathname + '#/'))
    }
    // Back from a code-flow sign-in: /trips/?code=...
    else if (q.has('code') || q.has('error')) finishSignIn()
  }, [])
  return (
    <AuthProvider>
      <Routes linkError={linkError} />
    </AuthProvider>
  )
}
