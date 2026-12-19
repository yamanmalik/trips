export default function Privacy() {
  return (
    <main className="privacy">
      <a className="back-link" href="#/">
        ‹ Trips
      </a>
      <h1>Privacy</h1>
      <p>This site is a small, personal trip planner for a group of friends. It is not a business and shows no ads.</p>
      <h2>What we collect</h2>
      <p>When you sign in with Google we receive your name, email address and profile picture. We use your name to match you to the trips you are on, and your email to show you which account you are signed in with.</p>
      <p>If you use trip expenses, we store the expenses and payments you and your friends add (description, amount, currency, date, who paid and how it was split).</p>
      <h2>Who can see it</h2>
      <ul>
        <li>Expenses for a trip are visible only to people on that trip.</li>
        <li>The trip owner can see the name and email of people who sign in, to link them to the right trip.</li>
        <li>Data is stored with Supabase (database and sign-in). Exchange rates come from the free Frankfurter service, which receives no personal data.</li>
        <li>We never sell or share your data with anyone else.</li>
      </ul>
      <h2>Deleting your data</h2>
      <p>Ask the trip owner, Yaman Malik, and your account and data will be deleted.</p>
      <p style={{ marginTop: 24, color: 'var(--muted)', fontSize: 14 }}>Last updated December 19, 2026.</p>
    </main>
  )
}
