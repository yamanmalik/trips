// Accounts: email + password sign-in, profile, countries visited and the leaderboard.
import { supabase } from '../expenses/api.js'

// Links in our emails come back here (see the Supabase email templates):
// /trips/?token_hash=...&type=email|recovery. Verifying a token hash works on any
// device, unlike the code flow, which needs the browser that asked for the email.
export const SITE = 'https://yamanmalik.com/trips/'
const redirect = () => (window.location.origin.includes('localhost') ? window.location.origin + import.meta.env.BASE_URL : SITE)

function check({ data, error }) {
  if (error) throw new Error(friendly(error))
  return data
}

function friendly(error) {
  const m = error?.message || String(error)
  if (/invalid login credentials/i.test(m)) return 'That email and password don’t match. If you signed up with Google, use Continue with Google, or reset your password to add one.'
  if (/email not confirmed/i.test(m)) return 'Confirm your email first. Check your inbox for the link we sent.'
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute and try again.'
  if (/should be different/i.test(m)) return 'Choose a password you haven’t used here before.'
  if (/database error saving new user/i.test(m)) return 'We couldn’t create that account. Check your username is free, your email is permanent, and your name uses letters only.'
  if (/username is taken/i.test(m)) return 'That username is already taken. Try another.'
  if (/expired|invalid.*(otp|token)/i.test(m)) return 'This link has expired or was already used. Ask for a new one.'
  return m
}

// Names: letters plus spaces, dashes and dots (Mary-Jane, St. John, M.). Same rule as the database.
const NAME = /^\p{L}[\p{L} .-]*$/u
const NAME_BAD = /  |--|\.\.|[ -]$/
// Names are tidied the same way everywhere: single spaces, and the first letter of the
// first and last word upper-case ("mohib mahmood" -> "Mohib Mahmood"). The database does the same.
const up1 = (w) => (w ? w.charAt(0).toLocaleUpperCase() + w.slice(1) : w)
export const capFirst = (s = '') => s.replace(/^(\s*)(\S)/, (_, sp, c) => sp + c.toLocaleUpperCase())
export const cleanName = (s = '') => {
  const w = s.trim().replace(/\s+/g, ' ').split(' ')
  w[0] = up1(w[0])
  w[w.length - 1] = up1(w[w.length - 1])
  return w.join(' ')
}
export const validName = (s) => NAME.test(cleanName(s)) && !NAME_BAD.test(cleanName(s)) && cleanName(s).length <= 40

export const USERNAME = /^[A-Za-z0-9._]{3,30}$/
export const usernameAvailable = async (u) => check(await supabase.rpc('username_available', { p_username: u.trim() }))
export const setMyDetails = async (first, last, u) =>
  check(await supabase.rpc('set_my_details', { p_first: cleanName(first), p_last: cleanName(last), p_username: u.trim() }))
export const tripCreators = async () => check(await supabase.rpc('trip_creators_list'))
export const publicProfile = async (u) => (check(await supabase.rpc('public_profile', { p_username: u })) || [])[0] || null
export const requestTripAccess = async (trip) => check(await supabase.rpc('request_trip_access', { p_trip: trip }))
export const myTripRequests = async () => check(await supabase.rpc('my_trip_requests'))
export const requestsForMyTrips = async () => check(await supabase.rpc('requests_for_my_trips'))
export const respondTripRequest = async (id, accept) => check(await supabase.rpc('respond_trip_request', { p_id: id, p_accept: accept }))
export const setMyUsername = async (u) => check(await supabase.rpc('set_my_username', { p_username: u.trim() }))

export async function signUp({ first, last, username, email, password }) {
  const f = cleanName(first)
  const l = cleanName(last)
  // Ask the server first, so a throwaway address gets a clear message.
  const ok = check(await supabase.rpc('signup_email_ok', { p_email: email.trim() }))
  if (ok === false) throw new Error('Please use a permanent email address. Temporary or throwaway emails can’t be used here.')
  const data = check(
    await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { first_name: f, last_name: l, full_name: `${f} ${l}`, username: username.trim() }, emailRedirectTo: redirect() },
    }),
  )
  // With email confirmation on, an address that already has an account comes back
  // with no identities (and no email is sent).
  if (data.user && !data.user.identities?.length) {
    const e = new Error('That email already has an account. Sign in, or use Continue with Google if that’s how you joined. Forgot your password? Reset it below.')
    e.code = 'exists'
    throw e
  }
  return data
}

export const changeEmail = async (email) => check(await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: redirect() }))

export const signIn = async ({ email, password }) => check(await supabase.auth.signInWithPassword({ email: email.trim(), password }))

export const sendReset = async (email) => check(await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect() }))

export const setPassword = async (password) => check(await supabase.auth.updateUser({ password }))

export const resendConfirm = async (email) =>
  check(await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: redirect() } }))

// Finish a link from one of our emails. Returns the type ('email' or 'recovery').
export async function verifyFromUrl(params) {
  const token_hash = params.get('token_hash')
  const type = params.get('type') === 'recovery' ? 'recovery' : 'email'
  check(await supabase.auth.verifyOtp({ token_hash, type }))
  return type
}

export async function loadProfile() {
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) return null
  const [profile, visited] = await Promise.all([
    supabase.from('profiles').select('username, display_name, home_country, show_on_leaderboard, flights_visibility, onboarded_at').eq('id', u.user.id).maybeSingle(),
    supabase.from('visited').select('country').eq('user_id', u.user.id),
  ])
  return { ...(check(profile) || {}), countries: check(visited).map((r) => r.country) }
}

export const saveOnboarding = async ({ name, home, countries, isPublic }) =>
  check(await supabase.rpc('save_onboarding', { p_name: name, p_home: home, p_countries: countries, p_public: isPublic }))

export const tripMemberUsernames = async (trip) => check(await supabase.rpc('trip_member_usernames', { p_trip: trip }))
export const leaderboard = async (limit = 100) => check(await supabase.rpc('travel_leaderboard', { p_limit: limit }))

export const deleteMyAccount = async () => {
  check(await supabase.rpc('delete_my_account'))
  await supabase.auth.signOut({ scope: 'local' })
}
