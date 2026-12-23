// Trips anyone can make: route, dates, airports, day plans and invites (Supabase).
import { supabase } from '../expenses/api.js'
import config from '../expenses/config.json'

function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}
const rpc = async (fn, args) => check(await supabase.rpc(fn, args))

const COLS = 'id, owner, title, country, start_date, end_date, stops, fly_in, fly_out, not_flying, cover, expenses, created_at'
export const listItineraries = async () => check(await supabase.from('itineraries').select(COLS).order('start_date'))
export const getItinerary = async (id) => check(await supabase.from('itineraries').select(COLS).eq('id', id).maybeSingle())
export const createItinerary = (p) => rpc('create_itinerary', { p })
export const updateItinerary = (id, p) => rpc('update_itinerary', { p_id: id, p })
export const deleteItinerary = (id) => rpc('delete_itinerary', { p_id: id })
export const leaveItinerary = (id) => rpc('leave_itinerary', { p_id: id })
export const setTripExpenses = (id, on) => rpc('set_itinerary_expenses', { p_id: id, p_on: on })
export const itineraryPeople = (id) => rpc('itinerary_people', { p_id: id })
export const findTravelers = (q) => rpc('find_travelers', { p_q: q })
export const travelFriends = () => rpc('my_travel_friends')
export const inviteToItinerary = (id, usernames) => rpc('invite_to_itinerary', { p_id: id, p_usernames: usernames })
export const uninvite = (id, user) => rpc('uninvite_from_itinerary', { p_id: id, p_user: user })
export const myInvites = () => rpc('my_itinerary_invites')
export const respondInvite = (id, accept, home) => rpc('respond_itinerary_invite', { p_id: id, p_accept: accept, p_home_airport: home || null })
export const setHomeAirport = (id, code) => rpc('set_itinerary_home_airport', { p_id: id, p_code: code })
export const inviteLink = async (id) => `https://yamanmalik.com/trips/#/join?k=${await rpc('itinerary_link', { p_id: id })}`
export const joinByLink = (token) => rpc('join_itinerary_link', { p_token: token })

const ENTRY_COLS = 'id, day, kind, name, at, place, note, created_by'
export const listEntries = async (id) =>
  check(await supabase.from('itinerary_entries').select(ENTRY_COLS).eq('itinerary_id', id).order('day').order('at', { nullsFirst: false }).order('id'))
export async function saveEntry(itineraryId, e) {
  const row = { day: e.day, kind: e.kind, name: e.name.trim(), at: e.at || null, place: e.place?.trim() || null, note: e.note?.trim() || null }
  if (e.id) return check(await supabase.from('itinerary_entries').update(row).eq('id', e.id).select(ENTRY_COLS).single())
  return check(await supabase.from('itinerary_entries').insert({ ...row, itinerary_id: itineraryId }).select(ENTRY_COLS).single())
}
export const deleteEntry = async (id) => check(await supabase.from('itinerary_entries').delete().eq('id', id))

// Landscape photos for a place, from Pexels through our cover-photo function (the key stays on the server).
const FN = `${config.supabaseUrl}/functions/v1/cover-photo`
export async function coverPhotos(place) {
  const { data } = await supabase.auth.getSession()
  const headers = { apikey: config.supabaseKey }
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`
  const res = await fetch(`${FN}?q=${encodeURIComponent(place)}`, { headers })
  if (!res.ok) return []
  const j = await res.json()
  return (j.photos || []).filter((p) => typeof p.url === 'string' && p.url.startsWith('https://images.pexels.com/'))
}
