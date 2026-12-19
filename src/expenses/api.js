// Supabase client and data calls for trip expenses. Loaded only when needed,
// so the rest of the site stays small and works without it.
import { createClient } from '@supabase/supabase-js'
import config from './config.json'

export const supabase = createClient(config.supabaseUrl, config.supabaseKey, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

const RETURN_KEY = 'auth:return'

// Google Identity Services: Google's own button signs the user in on this page and
// hands back an ID token, which Supabase verifies. Google's popup then names this
// site instead of the Supabase project address. Free, no redirect.
export const googleClientId = config.googleClientId || ''
let gisLoad
export function loadGoogle() {
  if (!googleClientId) return Promise.reject(new Error('no client id'))
  gisLoad ??= new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve(window.google)
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve(window.google)
    s.onerror = () => {
      gisLoad = null
      reject(new Error('Google sign-in could not load'))
    }
    document.head.appendChild(s)
  })
  return gisLoad
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Draws Google's button into `el`. onError gets a message when the token is refused.
export async function renderGoogleButton(el, { width, onError }) {
  const google = await loadGoogle()
  const raw = crypto.randomUUID() + crypto.randomUUID()
  const hashed = await sha256Hex(raw)
  google.accounts.id.initialize({
    client_id: googleClientId,
    nonce: hashed,
    ux_mode: 'popup',
    use_fedcm_for_button: true,
    callback: async ({ credential }) => {
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: credential, nonce: raw })
      if (error) onError?.(error.message)
    },
  })
  el.replaceChildren()
  google.accounts.id.renderButton(el, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    shape: 'pill',
    text: 'continue_with',
    logo_alignment: 'center',
    width: Math.min(400, Math.max(220, Math.round(width))),
  })
}

export async function signInWithGoogle() {
  sessionStorage.setItem(RETURN_KEY, window.location.hash || '#/')
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + import.meta.env.BASE_URL,
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

// After Google sends the user back to /trips/?code=..., finish the sign-in and
// put them back on the page they started from.
export async function finishSignIn() {
  await supabase.auth.getSession()
  const back = sessionStorage.getItem(RETURN_KEY) || '#/'
  sessionStorage.removeItem(RETURN_KEY)
  window.history.replaceState(null, '', window.location.pathname + back)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export const signOut = () => supabase.auth.signOut()

function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

export const linkMe = async () => check(await supabase.rpc('split_link_me'))
export const isAdmin = async () => check(await supabase.rpc('split_is_admin'))

export async function ensureGroup(trip, selfId) {
  const members = trip.participants.map((p) => ({ id: p.id, name: p.name, initials: p.initials }))
  return check(
    await supabase.rpc('split_ensure_group', {
      p_trip: trip.id,
      p_title: `${trip.title} ${trip.year}`,
      p_members: members,
      p_self: selfId,
    }),
  )
}

export async function loadGroup(tripId) {
  const [group, members, expenses] = await Promise.all([
    supabase.from('split_groups').select('trip_id, title, base_currency').eq('trip_id', tripId).maybeSingle(),
    supabase.from('split_members').select('member_id, name, initials, user_id').eq('trip_id', tripId),
    supabase
      .from('split_expenses')
      .select(
        'id, kind, description, category, currency, amount_minor, fx_rate, split_type, paid_by, spent_on, notes, created_by, created_at, updated_at, shares:split_shares(member_id, amount_minor, weight)',
      )
      .eq('trip_id', tripId)
      .order('spent_on', { ascending: false })
      .order('created_at', { ascending: false }),
  ])
  return {
    group: check(group),
    members: check(members),
    expenses: check(expenses).map((e) => ({ ...e, fx_rate: Number(e.fx_rate) })),
  }
}

export const saveExpense = async (payload) => check(await supabase.rpc('split_save_expense', { p: payload }))
export const deleteExpense = async (id) => check(await supabase.from('split_expenses').delete().eq('id', id))

export const inviteCode = async (tripId) => check(await supabase.rpc('split_invite_code', { p_trip: tripId }))
export const openSlots = async (tripId, code) => check(await supabase.rpc('split_open_slots', { p_trip: tripId, p_code: code }))
export const claim = async (tripId, memberId, code) =>
  check(await supabase.rpc('split_claim', { p_trip: tripId, p_member: memberId, p_code: code }))

export const memberEmails = async (tripId) => check(await supabase.rpc('split_member_emails', { p_trip: tripId }))
export const setMemberEmail = async (tripId, memberId, email) =>
  check(await supabase.rpc('split_set_member_email', { p_trip: tripId, p_member: memberId, p_email: email }))
export const unlink = async (tripId, memberId) => check(await supabase.rpc('split_unlink', { p_trip: tripId, p_member: memberId }))
export const rotateInvite = async (tripId) => check(await supabase.rpc('split_rotate_invite', { p_trip: tripId }))
export const myTrips = async () => check(await supabase.rpc('split_my_trips'))
export const peopleFor = async (tripId) => check(await supabase.rpc('split_people_for', { p_trip: tripId }))
export const adminLink = async (tripId, memberId, userId) =>
  check(await supabase.rpc('split_admin_link', { p_trip: tripId, p_member: memberId, p_user: userId }))
