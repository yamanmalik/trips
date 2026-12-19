# Trips

A small static site for upcoming trips (Vite + React on GitHub Pages), with Google sign-in
and Splitwise-style shared expenses backed by Supabase.

- Edit trip content in `src/data/trips.js` (itinerary, participants, currencies, projected cost, food, tips).
- Google Maps saved lists: paste a share link into any `mapsUrl` field and the button appears.
- Photos live in `public/img/` (Wikimedia Commons, CC0).

## Sign-in and expenses

- Sign in with Google on the trips page. Each person is matched to the trips where a participant
  has the same name as their Google account; other trips show greyed out. The owner (emails in the
  `split_admins` table) can link someone whose name differs, under Trip expenses → People.
- Every trip with participants gets its own expense group the first time the owner signs in.
- Expenses: who paid, split equally, by exact amounts, by percent or by shares, in any currency.
  Balances are kept in USD using the rate saved with each expense (free Frankfurter/ECB rates, no key).
  Settle-up suggests the fewest payments; recording a payment updates balances.
- Money is integer minor units everywhere (`src/expenses/money.js`).

### Security

The repo is public, so the database is the only gate. `src/expenses/config.json` holds only the
project URL and the publishable key, which ship in every browser bundle by design. All access is
controlled by row level security in `supabase/migrations/` (run them in order in the SQL editor).
Never commit a service_role or secret key.

## Run locally

    npm install
    npm run dev      # http://localhost:5173/trips/
    npm test         # money math + database security rules (in-memory Postgres)

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`.
`.github/workflows/keep-supabase-awake.yml` pings the database every 3 days so the free Supabase
project doesn't pause.
