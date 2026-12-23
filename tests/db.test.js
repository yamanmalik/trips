// Runs the real migrations in an in-memory Postgres (PGlite) with Supabase-style
// roles, then checks the row level security rules from each kind of user.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

const dir = new URL('../supabase/migrations/', import.meta.url)
const db = new PGlite({ extensions: { pgcrypto } })
const U = {
  yaman: { id: '11111111-1111-1111-1111-111111111111', email: 'owner@example.com', name: 'Yaman Malik' },
  abeer: { id: '22222222-2222-2222-2222-222222222222', email: 'abeer@example.com', name: 'abeer  LIAQAT' },
  mohib: { id: '33333333-3333-3333-3333-333333333333', email: 'mohib@example.com', name: 'Mohib Mahmood' },
  fake: { id: '44444444-4444-4444-4444-444444444444', email: 'fake@example.com', name: 'Abeer Liaqat' },
}

async function as(who, q, params = []) {
  await db.exec('reset role')
  const u = U[who]
  const claims = u ? JSON.stringify({ sub: u.id, email: u.email, app_metadata: { provider: 'google' }, user_metadata: { email_verified: true, full_name: u.name } }) : ''
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims])
  await db.exec(`set role ${u ? 'authenticated' : 'anon'}`)
  try {
    return (await db.query(q, params)).rows
  } finally {
    await db.exec('reset role')
  }
}
const denied = (p) => assert.rejects(p, /permission denied|not valid|Only |not in this trip|Sign in first/)
const M = (ids) => JSON.stringify(ids.map(([id, name]) => ({ id, name, initials: 'XX' })))

before(async () => {
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema extensions; create schema auth;
    grant usage on schema auth, extensions, public to anon, authenticated;
    create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb, raw_app_meta_data jsonb default '{"provider":"google"}');
    create table auth.identities(user_id uuid references auth.users(id) on delete cascade, provider text, identity_data jsonb, created_at timestamptz default now());
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true),'')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    grant execute on all functions in schema auth to anon, authenticated;
    -- Supabase's defaults hand everything to anon/authenticated; the migrations must revoke it.
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `)
  for (const f of fs.readdirSync(dir).sort()) await db.exec(fs.readFileSync(new URL(f, dir), 'utf8'))
  for (const u of Object.values(U)) {
    await db.query('insert into auth.users values ($1, $2, now(), null)', [u.id, u.email])
    await db.query(`insert into auth.identities(user_id, provider, identity_data) values ($1, 'google', jsonb_build_object('full_name', $2::text))`, [u.id, u.name])
  }
  await db.exec(`insert into split_admins values ('owner@example.com')`)
})

test('owner creates groups; nobody else can', async () => {
  await denied(as('fake', `select split_ensure_group('london','London',$1,'yaman')`, [M([['yaman', 'Yaman Malik']])]))
  const L = M([['yaman', 'Yaman Malik'], ['abeer', 'Abeer Liaqat'], ['mohib', 'Mohib Mahmood']])
  const C = M([['yaman', 'Yaman Malik'], ['abeer', 'Abeer Liaqat'], ['shehryar', 'Shehryar Malik']])
  await as('yaman', `select split_ensure_group('london','London',$1,'yaman')`, [L])
  await as('yaman', `select split_ensure_group('china','China',$1,'yaman')`, [C])
  assert.equal((await as('yaman', 'select * from split_my_trips()')).length, 2)
})

test('anon sees nothing and can only ping', async () => {
  for (const t of ['split_groups', 'split_members', 'split_expenses', 'split_shares', 'split_people', 'split_invites', 'split_admins'])
    await denied(as(null, `select * from ${t}`))
  await denied(as(null, 'select split_link_me()'))
  assert.equal((await as(null, 'select split_keepalive() is not null as ok'))[0].ok, true)
})

test('Google name links to matching trips, first come first served', async () => {
  assert.deepEqual((await as('abeer', 'select * from split_link_me() order by 1')).map((r) => r.split_link_me), ['china', 'london'])
  assert.deepEqual((await as('mohib', 'select * from split_link_me()')).map((r) => r.split_link_me), ['london'])
  assert.deepEqual(await as('mohib', 'select trip_id from split_groups'), [{ trip_id: 'london' }])
  // Someone else with the same Google name gets nothing once the slot is taken.
  assert.deepEqual(await as('fake', 'select * from split_link_me()'), [])
  assert.deepEqual(await as('fake', 'select trip_id from split_groups'), [])
})

test('members cannot write membership or read private columns', async () => {
  await denied(as('fake', `update split_members set user_id = auth.uid()`))
  await denied(as('fake', `insert into split_members(trip_id,member_id,name,initials,user_id) values ('london','x','x','x',auth.uid())`))
  await denied(as('abeer', 'select email from split_members'))
  await denied(as('abeer', 'select * from split_people'))
  assert.deepEqual(await as('fake', `select split_invite_code('london') c`), [{ c: null }])
  await denied(as('fake', `select split_claim('london','mohib','wrong')`))
  await denied(as('fake', `select split_admin_link('london','mohib',$1)`, [U.fake.id]))
})

test('expenses: members only, shares must add up', async () => {
  const exp = (o = {}) => JSON.stringify({ trip_id: 'london', description: 'Dinner', currency: 'GBP', amount_minor: 3000, fx_rate: 1.27, paid_by: 'yaman', shares: [{ member_id: 'yaman', amount_minor: 1000 }, { member_id: 'abeer', amount_minor: 1000 }, { member_id: 'mohib', amount_minor: 1000 }], ...o })
  await denied(as('fake', 'select split_save_expense($1)', [exp()]))
  await assert.rejects(as('abeer', 'select split_save_expense($1)', [exp({ amount_minor: 3001 })]), /add up/)
  await assert.rejects(as('abeer', 'select split_save_expense($1)', [exp({ shares: [{ member_id: 'shehryar', amount_minor: 3000 }] })]), /foreign key/)
  const [{ id }] = await as('abeer', 'select split_save_expense($1) id', [exp()])
  assert.equal((await as('mohib', 'select * from split_shares')).length, 3)
  assert.deepEqual(await as('fake', 'select * from split_expenses'), [])
  assert.deepEqual(await as('fake', 'delete from split_expenses returning id'), [])
  // Mohib isn't on the China trip, so he can't move an expense there or see it.
  await assert.rejects(as('mohib', 'select split_save_expense($1)', [exp({ id, trip_id: 'china' })]))
  // No direct writes that skip the add-up check.
  await denied(as('abeer', `update split_expenses set amount_minor = 1`))
  await denied(as('abeer', `insert into split_expenses(trip_id,description,currency,amount_minor,fx_rate,paid_by) values ('london','x','GBP',1,1,'abeer')`))
  await denied(as('abeer', `insert into split_shares(expense_id,trip_id,member_id,amount_minor) values ($1,'london','abeer',5)`, [id]))
  assert.equal((await as('mohib', 'delete from split_expenses returning id')).length, 1)
})

test('email sign-ups join by first name once confirmed', async () => {
  const sh = { id: '66666666-6666-6666-6666-666666666666', email: 'sh@example.com' }
  U.shehryar = sh
  await db.query(`insert into auth.users values ($1, $2, null, '{"full_name":"  shehryar "}')`, [sh.id, sh.email])
  assert.deepEqual(await as('shehryar', 'select * from split_link_me()'), [])
  await db.query('update auth.users set email_confirmed_at = now() where id = $1', [sh.id])
  assert.deepEqual((await as('shehryar', 'select * from split_link_me()')).map((r) => r.split_link_me), ['china'])
  // Renaming the account later doesn't change which name is matched.
  const ab = { id: '77777777-7777-7777-7777-777777777777', email: 'ab@example.com' }
  U.ab = ab
  await db.query(`insert into auth.users values ($1, $2, now(), '{"full_name":"Nobody"}')`, [ab.id, ab.email])
  await db.query(`update auth.users set raw_user_meta_data = '{"full_name":"Shehryar"}' where id = $1`, [ab.id])
  await db.exec(`update split_members set user_id = null, linked_via = null where member_id = 'shehryar'`)
  assert.deepEqual(await as('ab', 'select * from split_link_me()'), [])
  // A slot the owner reserved for an email can't be taken by name.
  await db.exec(`update split_members set email = 'real@example.com' where member_id = 'shehryar'`)
  assert.deepEqual(await as('shehryar', 'select * from split_link_me()'), [])
  await db.exec(`delete from auth.users where id = '${ab.id}'`)
  delete U.ab
  delete U.shehryar
})

test('trip access: request, creator accepts, requester joins', async () => {
  await db.query(`insert into trip_creators values ('london', $1)`, [U.yaman.id])
  await db.query(`update profiles set display_name = 'Yaman M.', username = 'yaman.m' where id = $1`, [U.yaman.id])
  assert.deepEqual(await as(null, 'select trip_id, username from trip_creators_list()'), [{ trip_id: 'london', username: 'yaman.m' }])
  await denied(as(null, `select request_trip_access('london')`))
  assert.equal((await as('mohib', `select request_trip_access('london') s`))[0].s, 'member')
  assert.equal((await as('fake', `select request_trip_access('london') s`))[0].s, 'pending')
  assert.equal((await as('fake', `select request_trip_access('london') s`))[0].s, 'pending')
  assert.deepEqual(await as('abeer', 'select * from requests_for_my_trips()'), [])
  const [req] = await as('yaman', 'select * from requests_for_my_trips()')
  assert.equal(req.trip_id, 'london')
  await denied(as('fake', 'select respond_trip_request($1, true)', [req.id]))
  await denied(as('abeer', 'select respond_trip_request($1, true)', [req.id]))
  assert.equal((await as('yaman', 'select respond_trip_request($1, true) s', [req.id]))[0].s, 'accepted')
  assert.deepEqual((await as('fake', 'select trip_id from split_my_trips()')).map((r) => r.trip_id), ['london'])
  assert.deepEqual(await as('fake', 'select * from my_trip_requests()'), [{ trip_id: 'london', status: 'accepted' }])
  await denied(as('fake', 'select * from trip_access_requests'))
  await db.query(`delete from split_members where member_id like 'guest-%'`)
})

test('profile links: trip member usernames for signed-in users only', async () => {
  await db.query(`update profiles set username = 'yaman.m' where id = $1`, [U.yaman.id])
  await denied(as(null, `select * from trip_member_usernames('london')`))
  const rows = await as('fake', `select * from trip_member_usernames('london')`)
  assert.ok(rows.some((r) => r.username === 'yaman.m'))
  assert.ok(rows.every((r) => Object.keys(r).sort().join() === 'member_id,username'))
})

test('sign-up rules: no throwaway emails, real first and last names', async () => {
  const add = (id, email, meta) => db.query(`insert into auth.users values ($1, $2, null, $3, '{"provider":"email"}')`, [id, email, meta])
  const ok = async (e) => (await db.query('select signup_email_ok($1) ok', [e])).rows[0].ok
  assert.equal(await ok('sam@gmail.com'), true)
  assert.equal(await ok('sam@sharklasers.com'), false)
  assert.equal(await ok('sam@x.mailinator.com'), false)
  await assert.rejects(add('77777777-7777-7777-7777-777777777771', 'a@10minutemail.com', { first_name: 'Sam', last_name: 'Lee' }), /throwaway/)
  await assert.rejects(add('77777777-7777-7777-7777-777777777772', 'b@example.com', { first_name: 'Sam' }), /First and last/)
  await assert.rejects(add('77777777-7777-7777-7777-777777777773', 'c@example.com', { first_name: 'Sam!', last_name: 'Lee' }), /First and last/)
  await assert.rejects(add('77777777-7777-7777-7777-777777777774', 'd@example.com', { first_name: "O'Neil", last_name: 'Lee' }), /First and last/)
  const vn = async (n) => (await db.query('select valid_person_name($1) ok', [n])).rows[0].ok
  assert.equal(await vn('M.'), true)
  assert.equal(await vn('St. John'), true)
  assert.equal(await vn('.Sam'), false)
  assert.equal(await vn('Sam..'), false)
  assert.equal(await vn('Sam_1'), false)
  await assert.rejects(add('77777777-7777-7777-7777-777777777776', 'f@example.com', { first_name: 'Mary', last_name: 'Lee' }), /Username/)
  await add('77777777-7777-7777-7777-777777777775', 'e@example.com', { first_name: ' Mary-Jane ', last_name: 'Núñez', username: 'mary.jane_1' })
  assert.equal((await db.query(`select username from profiles where email = 'e@example.com'`)).rows[0].username, 'mary.jane_1')
  const avail = async (u) => (await db.query('select username_available($1) ok', [u])).rows[0].ok
  assert.equal(await avail('MARY.JANE_1'), false)
  assert.equal(await avail('ab'), false)
  assert.equal(await avail('a-b-c'), false)
  assert.equal(await avail('free_name'), true)
  await assert.rejects(add('77777777-7777-7777-7777-777777777777', 'g@example.com', { first_name: 'Mo', last_name: 'Lee', username: 'Mary.Jane_1' }), /Username/)
  const r = (await db.query(`select raw_user_meta_data m from auth.users where email = 'e@example.com'`)).rows[0].m
  assert.equal(r.full_name, 'Mary-Jane Núñez')
  await db.query(`delete from auth.users where email = 'e@example.com'`)
})

test('usernames: pick once, unique, format checked', async () => {
  assert.equal((await as('abeer', `select set_my_username('abeer.l') v`))[0].v, 'abeer.l')
  await assert.rejects(as('mohib', `select set_my_username('ABEER.L')`), /taken/)
  await assert.rejects(as('mohib', `select set_my_username('mo!')`), /3 to 30/)
  assert.equal((await as('mohib', `select set_my_username('mohib_m') v`))[0].v, 'mohib_m')
  assert.deepEqual((await as('abeer', 'select username from profiles')).map((r) => r.username), ['abeer.l'])
  await denied(as('abeer', `update profiles set username = 'x_y_z'`))
  await assert.rejects(as('abeer', `select set_my_details('Ab3er', 'L.', 'abeer.l')`), /letters, spaces/)
  assert.equal((await as('abeer', `select set_my_details(' Abeer ', 'L.', 'abeer.l') v`))[0].v, 'Abeer L.')
})

test('profiles: one per account, unique email, own row only', async () => {
  assert.equal((await db.query('select count(*)::int n from profiles')).rows[0].n, 5)
  await assert.rejects(db.query(`insert into auth.users values ('55555555-5555-5555-5555-555555555555', 'ABEER@example.com', null, null)`), /unique/)
  assert.deepEqual((await as('abeer', 'select email from profiles')).map((r) => r.email), ['abeer@example.com'])
  await denied(as('abeer', `update profiles set hidden = true`))
  await denied(as('abeer', `update profiles set email = 'x@example.com'`))
  await denied(as('abeer', `update profiles set signup_name = 'Mohib'`))
  await assert.rejects(as('abeer', `update profiles set display_name = 'Mohib\u202E M'`), /check constraint/)
})

test('onboarding and the public leaderboard', async () => {
  await as('abeer', `select save_onboarding('Abeer L.', 'CA', array['CA','US','GB','FR'], true)`)
  await as('mohib', `select save_onboarding('Mohib M.', 'GB', array['GB','FR'], true)`)
  await as('fake', `select save_onboarding('Hidden', 'US', array['US','CA','GB','FR','IT'], false)`)
  await assert.rejects(as('mohib', `select save_onboarding('Mohib M.', 'GB', array['ZZ'], true)`), /foreign key/)
  const rows = await as(null, 'select * from travel_leaderboard(10)')
  assert.deepEqual(rows.map((r) => [r.display_name, Number(r.countries)]), [['Abeer L.', 4], ['Mohib M.', 2]])
  assert.deepEqual([...rows[1].codes].sort(), ['FR', 'GB'])
  assert.ok(!('email' in rows[0]))
  assert.ok('username' in rows[0])
  assert.equal((await as('mohib', 'select * from travel_leaderboard(10) where is_me')).length, 1)
  await denied(as(null, 'select * from profiles'))
  await denied(as(null, 'select * from visited'))
  assert.deepEqual(await as('abeer', 'select country from visited where user_id <> auth.uid()'), [])
})

test('delete my account removes profile and countries', async () => {
  await as('fake', 'select delete_my_account()')
  assert.equal((await db.query('select count(*)::int n from profiles where id = $1', [U.fake.id])).rows[0].n, 0)
  assert.equal((await db.query('select count(*)::int n from visited where user_id = $1', [U.fake.id])).rows[0].n, 0)
})

test('names start with a capital letter', async () => {
  const cap = async (n) => (await db.query('select cap_name($1) c', [n])).rows[0].c
  assert.equal(await cap('mohib mahmood'), 'Mohib Mahmood')
  assert.equal(await cap('mary-jane van der berg'), 'Mary-jane van der Berg')
  assert.equal(await cap('  st.  john '), 'St. John')
  assert.equal(await cap('Élodie'), 'Élodie')
  await as('mohib', `select set_my_details('mohib', 'mahmood', 'mohib.m2')`)
  assert.equal((await as('mohib', 'select display_name from profiles where id = auth.uid()'))[0].display_name, 'Mohib Mahmood')
  await db.query(`insert into auth.users values ('88888888-8888-8888-8888-888888888881', 'zed@example.com', null, '{"first_name":"zed","last_name":"lee","username":"zed.lee"}', '{"provider":"email"}')`)
  const meta = (await db.query(`select raw_user_meta_data m from auth.users where id = '88888888-8888-8888-8888-888888888881'`)).rows[0].m
  assert.equal(meta.full_name, 'Zed Lee')
})

test('flights are private to their owner', async () => {
  await as('abeer', `insert into flights(origin, dest, flight_no, flown_on) values ('JFK','LHR','VS4','2027-01-11')`)
  await as('abeer', `insert into flights(origin, dest) values ('YYZ','JFK')`)
  assert.equal((await as('abeer', 'select count(*)::int n from flights'))[0].n, 2)
  assert.equal((await as('mohib', 'select count(*)::int n from flights'))[0].n, 0)
  assert.deepEqual(await as('mohib', `update flights set dest = 'CDG' returning id`), [])
  assert.deepEqual(await as('mohib', `delete from flights returning id`), [])
  await denied(as('mohib', `insert into flights(user_id, origin, dest) values ('${U.abeer.id}','JFK','LHR')`).catch((e) => { throw new Error('permission denied: ' + e.message) }))
  await denied(as(null, 'select * from flights'))
  await assert.rejects(as('abeer', `insert into flights(origin, dest) values ('JFK','JFK')`))
  await assert.rejects(as('abeer', `insert into flights(origin, dest) values ('jfk','LHR')`))
  await assert.rejects(as('abeer', `insert into flights(origin, dest, flight_no) values ('JFK','LHR','hello')`))
})

test('trips anyone can make: nights rule, invites, plans after accept', async () => {
  await db.query(`update profiles set username = 'yaman.t', hidden = false where id = $1`, [U.yaman.id])
  await db.query(`update profiles set username = 'abeer.t', hidden = false where id = $1`, [U.abeer.id])
  await db.query(`update profiles set username = 'mohib.t', hidden = false where id = $1`, [U.mohib.id])
  const trip = (stops, extra = {}) => JSON.stringify({ title: 'China', country: 'CN', start_date: '2027-05-14', end_date: '2027-05-20', stops, fly_in: 'pek', fly_out: 'CKG', ...extra })
  await denied(as(null, `select create_itinerary($1::jsonb)`, [trip([{ city: 'Beijing', nights: 6 }])]))
  await assert.rejects(as('yaman', `select create_itinerary($1::jsonb)`, [trip([{ city: 'Beijing', nights: 6 }, { city: 'Shanghai', nights: 0 }])]), /at least 1 night/)
  await assert.rejects(as('yaman', `select create_itinerary($1::jsonb)`, [trip([{ city: 'Beijing', nights: 2 }, { city: 'Shanghai', nights: 2 }])]), /add up/)
  await assert.rejects(as('yaman', `select create_itinerary($1::jsonb)`, [trip([{ city: 'Beijing', nights: 6 }], { cover: { url: 'https://evil.example/x.jpg' } })]), /Pexels/)
  const id = (await as('yaman', `select create_itinerary($1::jsonb) id`, [trip([{ city: ' Beijing ', nights: 3 }, { city: 'Chongqing', nights: 3 }], { cover: { url: 'https://images.pexels.com/photos/1/a.jpg', photographer: 'A', junk: 'x' } })]))[0].id
  const row = (await as('yaman', `select * from itineraries where id = $1`, [id]))[0]
  assert.equal(row.fly_in, 'PEK')
  assert.equal(row.stops[0].city, 'Beijing')
  assert.equal(row.cover.junk, undefined)
  // Others can't see it or add plans until invited and accepted.
  assert.equal((await as('abeer', `select count(*)::int n from itineraries`))[0].n, 0)
  await assert.rejects(as('abeer', `insert into itinerary_entries(itinerary_id, day, kind, name) values ($1, '2027-05-15', 'lunch', 'Duck')`, [id]))
  await denied(as('abeer', `select invite_to_itinerary($1, array['mohib.t'])`, [id]))
  assert.equal((await as('abeer', `select count(*)::int n from find_travelers('yaman')`))[0].n, 1)
  assert.equal((await as(null, `select 1`)).length, 1)
  await denied(as(null, `select * from find_travelers('yaman')`))
  assert.equal((await as('yaman', `select invite_to_itinerary($1, array['abeer.t', 'nobody.here', 'yaman.t']) n`, [id]))[0].n, 1)
  const inv = await as('abeer', `select * from my_itinerary_invites()`)
  assert.equal(inv.length, 1)
  assert.equal(inv[0].inviter_username, 'yaman.t')
  // Invited: sees the preview, not the plans.
  await as('yaman', `insert into itinerary_entries(itinerary_id, day, kind, name, at) values ($1, '2027-05-15', 'sunrise', 'Great Wall', '05:10')`, [id])
  assert.equal((await as('abeer', `select count(*)::int n from itineraries`))[0].n, 1)
  assert.equal((await as('abeer', `select count(*)::int n from itinerary_entries`))[0].n, 0)
  await denied(as('abeer', `select itinerary_link($1)`, [id]))
  await assert.rejects(as('yaman', `insert into itinerary_entries(itinerary_id, day, kind, name) values ($1, '2027-06-15', 'lunch', 'Late')`, [id]), /outside/)
  assert.equal((await as('abeer', `select respond_itinerary_invite($1, true, 'yyz') r`, [id]))[0].r, 'accepted')
  assert.equal((await as('abeer', `select count(*)::int n from itinerary_entries`))[0].n, 1)
  await as('abeer', `insert into itinerary_entries(itinerary_id, day, kind, name) values ($1, '2027-05-16', 'dinner', 'Hotpot')`, [id])
  const people = await as('abeer', `select username, status, home_airport from itinerary_people($1)`, [id])
  assert.deepEqual(people.map((p) => p.username), ['yaman.t', 'abeer.t'])
  assert.equal(people[1].home_airport, 'YYZ')
  // Only the owner edits the trip; shrinking the dates drops plans outside them.
  await denied(as('abeer', `select update_itinerary($1, '{"title":"Mine"}')`, [id]))
  await assert.rejects(as('yaman', `select update_itinerary($1, '{"end_date":"2027-05-16"}')`, [id]), /add up/)
  await as('yaman', `select update_itinerary($1, $2::jsonb)`, [id, JSON.stringify({ end_date: '2027-05-15', stops: [{ city: 'Beijing', nights: 1 }] })])
  assert.equal((await as('yaman', `select count(*)::int n from itinerary_entries`))[0].n, 1)
  // Mohib joins with the link; Abeer can't delete the trip; the owner can.
  const tok = (await as('abeer', `select itinerary_link($1) t`, [id]))[0].t
  assert.equal((await as('mohib', `select join_itinerary_link($1) id`, [tok]))[0].id, id)
  assert.equal((await as('mohib', `select count(*)::int n from itinerary_entries`))[0].n, 1)
  await assert.rejects(as('mohib', `select join_itinerary_link('nope')`), /no longer works/)
  await denied(as('abeer', `select delete_itinerary($1)`, [id]))
  await denied(as('abeer', `select * from itinerary_links`))
  await as('yaman', `select delete_itinerary($1)`, [id])
  assert.equal((await as('abeer', `select count(*)::int n from itineraries`))[0].n, 0)
})

test('friends: request, accept, decline, cancel, remove', async () => {
  const rel = async (me, other) => (await as(me, `select relation from public_profile($1)`, [other]))[0].relation
  const inbox = async (me) => (await as(me, `select username from my_friends() where relation = 'in'`)).map((r) => r.username)
  await db.exec('delete from friendships')
  await denied(as(null, `select send_friend_request('abeer.t')`))
  await denied(as(null, 'select * from my_friends()'))
  await denied(as('mohib', 'select * from friendships'))
  await denied(as('mohib', `insert into friendships(a, b, requested_by, status) values ('${U.abeer.id}', '${U.mohib.id}', '${U.mohib.id}', 'accepted')`))
  await denied(as('mohib', `select friend_relation('${U.abeer.id}')`))
  await assert.rejects(as('mohib', `select send_friend_request('nobody.here')`), /No one has/)
  await assert.rejects(as('mohib', `select send_friend_request('mohib.t')`), /you/)
  // Ask; only the other person can accept.
  assert.equal((await as('mohib', `select send_friend_request('ABEER.t') r`))[0].r, 'out')
  assert.deepEqual([await rel('mohib', 'abeer.t'), await rel('abeer', 'mohib.t')], ['out', 'in'])
  assert.deepEqual(await inbox('abeer'), ['mohib.t'])
  await assert.rejects(as('mohib', `select respond_friend_request('abeer.t', true)`), /no longer/)
  await assert.rejects(as('yaman', `select respond_friend_request('mohib.t', true)`), /no longer/)
  assert.equal((await as('abeer', `select remove_friend('mohib.t') r`))[0].r, 'in') // can't delete a request to me
  // Decline: gone on both sides, and he can't ask again for a week.
  assert.equal((await as('abeer', `select respond_friend_request('mohib.t', false) r`))[0].r, 'none')
  assert.deepEqual([await rel('mohib', 'abeer.t'), await rel('abeer', 'mohib.t'), await inbox('abeer')], ['none', 'none', []])
  assert.deepEqual(await as('mohib', 'select * from my_friends()'), [])
  await assert.rejects(as('mohib', `select send_friend_request('abeer.t')`), /declined your last request/)
  await as('mohib', `select remove_friend('abeer.t')`) // doesn't clear the wait
  await assert.rejects(as('mohib', `select send_friend_request('abeer.t')`), /declined your last request/)
  // A week later it counts again.
  await db.exec(`update friendships set decided_at = now() - interval '8 days'`)
  await as('mohib', `select send_friend_request('abeer.t')`)
  assert.deepEqual(await inbox('abeer'), ['mohib.t'])
  // She adds him instead of tapping Accept: same thing.
  assert.equal((await as('abeer', `select send_friend_request('mohib.t') r`))[0].r, 'friend')
  assert.equal(await rel('mohib', 'abeer.t'), 'friend')
  assert.deepEqual((await as('mohib', 'select relation, username from my_friends()')), [{ relation: 'friend', username: 'abeer.t' }])
  assert.equal((await as('mohib', `select relation from find_travelers('abeer.')`))[0].relation, 'friend')
  assert.equal((await as('mohib', `select * from find_travelers('__')`)).length, 0)
  assert.ok((await as('mohib', 'select username from my_travel_friends()')).some((r) => r.username === 'abeer.t'))
  assert.equal((await as('mohib', `select remove_friend('abeer.t') r`))[0].r, 'none')
  assert.equal(await rel('abeer', 'mohib.t'), 'none')
})

test('flights on profiles: friends only, airports only, never upcoming', async () => {
  await db.exec('delete from friendships; delete from flights')
  await as('abeer', `insert into flights(origin, dest, flight_no, flown_on) values ('YYZ','LHR','AC848','2024-05-01'), ('JFK','NCE',null,current_date), ('JFK','PEK','CA982','2027-05-14')`)
  await as('abeer', `insert into flights(origin, dest) values ('LHR','CDG')`)
  const see = async (who) => as(who, `select * from user_flights('abeer.t')`)
  const access = async (who) => (await as(who, `select flights from public_profile('abeer.t')`))[0].flights
  assert.deepEqual([await see('mohib'), await access('mohib')], [[], 'friends'])
  await as('mohib', `select send_friend_request('abeer.t')`)
  assert.deepEqual(await see('mohib'), []) // asking isn't enough
  await as('abeer', `select respond_friend_request('mohib.t', true)`)
  assert.deepEqual(await see('mohib'), [{ origin: 'LHR', dest: 'CDG' }, { origin: 'YYZ', dest: 'LHR' }])
  assert.equal(await access('mohib'), 'visible')
  assert.equal((await as('mohib', 'select count(*)::int n from flights'))[0].n, 0) // the table stays private
  assert.deepEqual(await see('yaman'), [])
  await as('abeer', `select set_flights_visibility('me')`)
  assert.deepEqual([await see('mohib'), await access('mohib')], [[], 'private'])
  await as('abeer', `select set_flights_visibility('everyone')`)
  assert.equal((await see('yaman')).length, 2)
  await denied(see(null))
  await assert.rejects(as('abeer', `select set_flights_visibility('all')`))
  await denied(as('mohib', `update profiles set flights_visibility = 'everyone'`))
  await as('abeer', `select set_flights_visibility('friends')`)
})

test('people already on a trip together start as friends, once', async () => {
  const sql = fs.readFileSync(new URL('017_friends.sql', dir), 'utf8')
  await db.exec('delete from friendships')
  await db.exec(sql)
  const pairs = async () => (await db.query('select count(*)::int n from friendships')).rows[0].n
  const n = await pairs()
  assert.ok(n >= 3)
  assert.equal((await as('yaman', `select relation from public_profile('abeer.t')`))[0].relation, 'friend')
  await as('yaman', `select remove_friend('abeer.t')`)
  await db.exec(sql)
  assert.equal(await pairs(), n - 1)
})

test('made trips: expenses only when chosen, and they follow the trip’s people', async () => {
  const n = async (q, p) => (await db.query(q, p)).rows[0].n
  const make = async (extra) => (await as('yaman', `select create_itinerary($1::jsonb) id`, [JSON.stringify({ title: 'Peru', country: 'PE', start_date: '2027-08-01', end_date: '2027-08-04', stops: [{ city: 'Lima', nights: 3 }], not_flying: true, ...extra })]))[0].id
  const slot = (who) => 'u-' + U[who].id.replaceAll('-', '')
  const exp = (trip_id, paid, shares) => JSON.stringify({ trip_id, description: 'Ceviche', currency: 'USD', fx_rate: 1, paid_by: slot(paid), amount_minor: shares.length * 1000, shares: shares.map((w) => ({ member_id: slot(w), amount_minor: 1000 })) })
  const names = async (id) => (await db.query('select name from split_members where trip_id = $1 and user_id is not null order by name', [id])).rows.map((r) => r.name.split(' ')[0])
  const groups = await n('select count(*)::int n from split_groups')
  const before = await n('select count(*)::int n from split_members')

  // Off: nothing in the expense tables, even as people join.
  const off = await make({})
  const join = async (who, id) => as(who, 'select join_itinerary_link($1)', [(await as('yaman', 'select itinerary_link($1) t', [id]))[0].t])
  await join('abeer', off)
  assert.equal(await n('select count(*)::int n from split_groups'), groups)
  assert.equal(await n('select count(*)::int n from split_members'), before)

  // On: the maker is in; an invite alone isn't enough; accepting is.
  const id = await make({ expenses: true })
  assert.equal((await as('yaman', 'select expenses from itineraries where id = $1', [id]))[0].expenses, true)
  assert.deepEqual(await names(id), ['Yaman'])
  await as('yaman', `select invite_to_itinerary($1, array['abeer.t'])`, [id])
  assert.deepEqual(await names(id), ['Yaman'])
  await denied(as('abeer', 'select split_save_expense($1)', [exp(id, 'abeer', ['abeer'])]))
  await as('abeer', 'select respond_itinerary_invite($1, true)', [id])
  await join('mohib', id)
  assert.deepEqual(await names(id), ['Abeer', 'Mohib', 'Yaman'])
  const [{ e }] = await as('abeer', 'select split_save_expense($1) e', [exp(id, 'abeer', ['yaman', 'abeer'])])
  assert.equal((await as('mohib', 'select * from split_shares where trip_id = $1', [id])).length, 2)
  await as('mohib', `select set_my_details('Moe', 'Mahmood', 'mohib.t')`)
  assert.deepEqual(await names(id), ['Abeer', 'Moe', 'Yaman'])
  await as('mohib', `select set_my_details('Mohib', 'Mahmood', 'mohib.t')`)

  // Leaving: gone if no money was recorded, kept in the history (without access) if it was.
  await as('mohib', 'select leave_itinerary($1)', [id])
  await as('abeer', 'select leave_itinerary($1)', [id])
  assert.equal(await n('select count(*)::int n from split_members where trip_id = $1', [id]), 2)
  assert.deepEqual(await names(id), ['Yaman'])
  assert.deepEqual(await as('abeer', 'select * from split_expenses where trip_id = $1', [id]), [])
  // Signing in with the same name doesn't get anyone back in; a new invite does.
  await as('abeer', 'select * from split_link_me()')
  assert.deepEqual(await names(id), ['Yaman'])
  await join('abeer', id)
  assert.equal((await as('abeer', 'select * from split_expenses where trip_id = $1', [id])).length, 1)

  // Only the maker switches it, and never off over recorded money.
  await denied(as('abeer', 'select set_itinerary_expenses($1, false)', [id]))
  await denied(as(null, 'select set_itinerary_expenses($1, true)', [id]))
  await denied(as('abeer', 'select itin_split_add($1, $2)', [id, U.mohib.id]))
  await denied(as('abeer', 'update itineraries set expenses = false'))
  await assert.rejects(as('yaman', 'select set_itinerary_expenses($1, false)', [id]), /has expenses/)
  await as('abeer', 'delete from split_expenses where id = $1', [e])
  assert.equal((await as('yaman', 'select set_itinerary_expenses($1, false) v', [id]))[0].v, false)
  assert.equal(await n('select count(*)::int n from split_groups'), groups)
  // Turned on later, everyone already on the trip is in.
  await as('yaman', 'select set_itinerary_expenses($1, true)', [id])
  await as('yaman', 'select set_itinerary_expenses($1, true)', [id])
  assert.deepEqual(await names(id), ['Abeer', 'Yaman'])

  // Deleting the trip takes its expenses with it, and nothing else.
  await as('yaman', 'select split_save_expense($1)', [exp(id, 'yaman', ['yaman', 'abeer'])])
  await as('yaman', 'select delete_itinerary($1)', [id])
  await as('yaman', 'select delete_itinerary($1)', [off])
  assert.equal(await n('select count(*)::int n from split_groups'), groups)
  assert.equal(await n('select count(*)::int n from split_members'), before)
  assert.equal(await n('select count(*)::int n from split_expenses where trip_id = $1', [id]), 0)
})
