// Friends: requests, search and what a profile shows (see migration 017).
import { supabase } from '../expenses/api.js'

const rpc = async (fn, args) => {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data
}

// [{ relation: 'friend' | 'in' | 'out', username, display_name, home_country, countries }]
export const myFriends = () => rpc('my_friends')
// These answer with how you now stand: 'none', 'out' (sent), 'in' (they asked) or 'friend'.
export const sendRequest = (username) => rpc('send_friend_request', { p_username: username })
export const respondRequest = (username, accept) => rpc('respond_friend_request', { p_username: username, p_accept: accept })
export const removeFriend = (username) => rpc('remove_friend', { p_username: username })
// Someone's past flights, airports only: [{ origin, dest }]
export const userFlights = (username) => rpc('user_flights', { p_username: username })
export const setFlightsVisibility = (value) => rpc('set_flights_visibility', { p_value: value })

export const profileUrl = (username) => `https://yamanmalik.com/trips/#/u/${encodeURIComponent(username)}`
export const firstName = (p) => (p?.display_name || p?.username || '').split(' ')[0]
export const nCountries = (n) => `${n} ${Number(n) === 1 ? 'country' : 'countries'}`
