import { trips } from '../data/trips.js'
import { asset } from '../lib.js'
import { SignInButton } from '../components/SignIn.jsx'

// Signed-out landing: a tilted stack of trip photos, the wordmark and Google sign-in.
export default function Splash() {
  const upcoming = [...trips].sort((a, b) => a.start.localeCompare(b.start))
  const shots = ['nyc', 'china', 'london-monaco'].map((id) => trips.find((t) => t.id === id)).filter(Boolean)
  return (
    <main className="splash">
      <p className="splash-brand">
        <span className="splash-mark" aria-hidden="true">T</span>TripPlanner
      </p>
      <div className="splash-photos" aria-hidden="true">
        {shots.map((t, i) => (
          <img key={t.id} className={`splash-photo splash-photo--${i}`} src={asset(t.image)} alt="" />
        ))}
      </div>
      <div className="splash-copy">
        <p className="splash-kicker">Gate open · {upcoming.length} trips</p>
        <h1 className="splash-title">Trips</h1>
        <p className="splash-lede">The plan, the people and who owes whom. Sign in to board.</p>
        <SignInButton />
        <p className="splash-fine">
          We match you to your trips by your Google name · <a href="#/privacy">Privacy</a>
        </p>
      </div>
    </main>
  )
}
