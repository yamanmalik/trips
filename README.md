# Trips

A small static site for upcoming trips (Vite + React, no backend).

- Edit trip content in `src/data/trips.js` (itinerary, hotels, costs, food, tips).
- Google Maps saved lists: paste a share link into any `mapsUrl` field and the button appears.
- Photos live in `public/img/` (Wikimedia Commons, credited in the footer).

## Run locally

    npm install
    npm run dev

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`.
The base path is taken from the repo name (`/<repo>/`), so renaming the repo needs no code change.
For a local build with another path: `BASE_PATH=/something/ npm run build`.
