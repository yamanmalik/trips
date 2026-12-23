// Expenses for a trip someone made: the same screen as the built-in trips, for people who
// accepted the invite. Inviting from here is the trip's own invite.
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth.jsx'
import ExpensesPage from '../expenses/ExpensesPage.jsx'
import * as api from './api.js'
import { asExpenseTrip } from './expenses.js'
import InviteSheet from './InviteSheet.jsx'

export default function ItinExpenses({ id }) {
  const auth = useAuth()
  const [state, setState] = useState(null) // { trip, people }
  const [inviting, setInviting] = useState(false)
  const load = useCallback(async () => {
    try {
      const [t, people] = await Promise.all([api.getItinerary(id), api.itineraryPeople(id)])
      setState({ itin: t, trip: t && asExpenseTrip(t), people: people || [] })
    } catch (e) {
      setState({ error: e.message, people: [] })
    }
  }, [id])
  useEffect(() => {
    load()
  }, [load])

  if (!state) return <div className="boot" role="status"><span className="boot-dot" /></div>
  const { itin, trip, people, error } = state
  const joined = people.find((p) => p.is_me)?.status === 'accepted'
  if (!itin || !joined || !itin.expenses)
    return (
      <main className="it-empty">
        <a className="back-link" href={itin ? `#/t/${id}` : '#/'}>‹ {itin ? itin.title : 'Trips'}</a>
        <h1>{!itin ? 'This trip isn’t shared with you' : !joined ? 'Accept the invite first' : 'Expenses are off for this trip'}</h1>
        <p>
          {error ||
            (!itin
              ? 'Ask whoever made it to invite you, or open their invite link.'
              : !joined
                ? 'Expenses unlock once you’re on the trip.'
                : itin.owner === auth.user?.id
                  ? 'Turn them on from the trip’s ⋯ menu.'
                  : 'Whoever made the trip can turn them on.')}
        </p>
      </main>
    )
  return (
    <>
      <ExpensesPage trip={trip} onInvite={() => setInviting(true)} />
      {inviting && (
        <InviteSheet trip={itin} people={people} isOwner={itin.owner === auth.user?.id} onClose={() => setInviting(false)} onChanged={load} />
      )}
    </>
  )
}
