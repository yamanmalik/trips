export default function Privacy() {
  return (
    <main className="privacy">
      <a className="back-link" href="#/">
        ‹ Trips
      </a>
      <h1>Privacy</h1>
      <p>This site is a small, personal trip planner for a group of friends. It is not a business and shows no ads.</p>
      <h2>What we collect</h2>
      <p>
        You can sign in with Google or with an email and password. With Google we receive your name, email address and
        profile picture. With email we store your name, your email and a securely hashed password (we never see the
        password itself). We use your name and email to match you to the trips you are on and to show which account you are
        signed in with.
      </p>
      <p>
        When you set up your account you choose a display name, your home country and the countries you have visited, and
        whether to appear on the leaderboard.
      </p>
      <p>If you use trip expenses, we store the expenses and payments you and your friends add (description, amount, currency, date, who paid and how it was split).</p>
      <h2>Who can see it</h2>
      <ul>
        <li>The leaderboard is public. If you opt in, it shows your display name, your home country’s flag and the countries you picked. It never shows your email. You can opt out at any time.</li>
        <li>People who are signed in can find you by name or username and open your profile. It shows your name, username and home flag, plus your countries if you’re on the leaderboard.</li>
        <li>If you log flights, only your friends can see your routes and totals on your profile, unless you change that under Settings. Nobody else ever sees the dates, flight numbers or upcoming flights.</li>
        <li>Expenses for a trip are visible only to people on that trip.</li>
        <li>The trip owner can see the name and email of people who sign in, to link them to the right trip.</li>
        <li>Data is stored with Supabase (database and sign-in). Sign-in emails are sent through Resend. Exchange rates come from the free Frankfurter service, which receives no personal data.</li>
        <li>We never sell or share your data with anyone else.</li>
      </ul>
      <h2>Deleting your data</h2>
      <p>
        Open the account menu and choose Delete account. That removes your sign-in, profile and countries straight away. If
        you have shared expenses on a trip, ask the trip owner, Yaman Malik, to remove them first.
      </p>
      <p style={{ marginTop: 24, color: 'var(--muted)', fontSize: 14 }}>Last updated December 22, 2026.</p>
    </main>
  )
}
