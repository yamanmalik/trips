import { useAuth } from '../auth.jsx'
import { SignInCard } from '../components/SignIn.jsx'

export default function Locked({ trip }) {
  const { status, user, error, refresh } = useAuth()
  const name = user?.user_metadata?.full_name || user?.user_metadata?.name
  return (
    <main className="locked">
      <a className="back-link" href="#/">
        ‹ All trips
      </a>
      <span className="locked-icon" aria-hidden="true">
        🔒
      </span>
      <h1>
        {trip.title} {trip.year}
      </h1>
      {status === 'signedOut' ? (
        <SignInCard title="Sign in to see this trip" />
      ) : status === 'error' ? (
        <>
          <p>Couldn’t check your trips: {error}</p>
          <button type="button" className="xp-btn" onClick={refresh}>
            Try again
          </button>
        </>
      ) : (
        <p>
          You’re not part of this trip. {name ? `Your Google name, ${name}, isn’t on the list for it.` : ''} If that’s a
          mistake, ask Yaman to add you.
        </p>
      )}
    </main>
  )
}
