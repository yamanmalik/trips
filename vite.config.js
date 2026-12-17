import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site is served from a sub-path (e.g. yamanmalik.com/trips/).
// Change it with the BASE_PATH env var, e.g. BASE_PATH=/trips/ npm run build
// or BASE_PATH=/ for a host that serves from the root (Netlify, Cloudflare Pages, Vercel).
const base = process.env.BASE_PATH || '/trips/'

export default defineConfig({
  base,
  plugins: [react()],
})
