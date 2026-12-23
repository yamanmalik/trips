-- 017: friends (Yaman, Dec 2026). Send, accept, decline and cancel friend requests,
-- and see a friend's flights on their profile.
--  * One row per pair of people. Everything goes through the functions below; the
--    table itself can't be read or written from the site.
--  * Declining is quiet: the person who asked still sees "Request sent", and asking
--    again within a week doesn't bother the other person.
--  * Flights are for friends only unless someone changes it. Other people only ever
--    get the two airports: never dates, flight
--    numbers, or flights dated today or later.
-- Safe to run more than once.

create table if not exists public.friendships (
  a            uuid not null references auth.users (id) on delete cascade,
  b            uuid not null references auth.users (id) on delete cascade,
  requested_by uuid not null,
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  withdrawn    boolean not null default false,   -- a declined request its sender has since cancelled
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  primary key (a, b),
  check (a < b),
  check (requested_by in (a, b))
);
create index if not exists friendships_b on public.friendships (b);
alter table public.friendships enable row level security;   -- no policies: functions only
revoke all on public.friendships from anon, authenticated;

alter table public.profiles add column if not exists flights_visibility text not null default 'friends';
alter table public.profiles drop constraint if exists profiles_flights_visibility_check;
alter table public.profiles add constraint profiles_flights_visibility_check
  check (flights_visibility in ('everyone', 'friends', 'me'));

-- People who already share a trip start as friends. (Later trips don't add friends by
-- themselves, and running this again never brings back a friend someone removed: it only
-- runs while the table is empty.)
insert into public.friendships (a, b, requested_by, status, decided_at)
select distinct least(x.u, y.u), greatest(x.u, y.u), least(x.u, y.u), 'accepted', now()
  from (select 's:' || trip_id as t, user_id as u from public.split_members where user_id is not null
        union select 'i:' || itinerary_id::text, user_id from public.itinerary_members where status = 'accepted') x
  join (select 's:' || trip_id as t, user_id as u from public.split_members where user_id is not null
        union select 'i:' || itinerary_id::text, user_id from public.itinerary_members where status = 'accepted') y
    on y.t = x.t and y.u <> x.u
 where not exists (select 1 from public.friendships)
on conflict do nothing;

-- How the signed-in person stands with someone: me, friend, in (they asked me),
-- out (I asked them) or none. Internal.
create or replace function public.friend_relation(p_other uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when p_other = auth.uid() then 'me'
    else coalesce((
      select case
        when f.status = 'accepted' then 'friend'
        when f.requested_by = auth.uid() then case when f.withdrawn then 'none' else 'out' end
        when f.status = 'pending' then 'in'
        else 'none' end
      from public.friendships f
      where f.a = least(p_other, auth.uid()) and f.b = greatest(p_other, auth.uid())), 'none')
  end
$$;

-- Someone's flights, as the signed-in person may see them: visible, friends or private. Internal.
create or replace function public.flights_access(p_other uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when p.id = auth.uid() then 'visible'
    when p.hidden or p.flights_visibility = 'me' then 'private'
    when p.flights_visibility = 'everyone' or public.friend_relation(p.id) = 'friend' then 'visible'
    else 'friends' end
  from public.profiles p where p.id = p_other
$$;

create or replace function public.send_friend_request(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_to uuid; f public.friendships;
begin
  if v_me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_me and username is not null) then
    raise exception 'Pick a username first';
  end if;
  select id into v_to from public.profiles where lower(username) = lower(btrim(p_username)) and not hidden;
  if v_to is null then raise exception 'No one has that username'; end if;
  if v_to = v_me then raise exception 'That’s you'; end if;

  insert into public.friendships (a, b, requested_by) values (least(v_me, v_to), greatest(v_me, v_to), v_me)
  on conflict (a, b) do nothing;
  select * into f from public.friendships where a = least(v_me, v_to) and b = greatest(v_me, v_to) for update;

  if f.status = 'pending' and f.requested_by = v_to then          -- they had already asked: that's a yes
    update public.friendships set status = 'accepted', decided_at = now() where a = f.a and b = f.b;
  elsif f.status = 'declined' then
    if f.requested_by = v_to or f.decided_at < now() - interval '7 days' then
      update public.friendships set status = 'pending', requested_by = v_me, withdrawn = false, created_at = now(), decided_at = null
       where a = f.a and b = f.b;
    else
      update public.friendships set withdrawn = false where a = f.a and b = f.b;
    end if;
  end if;

  if (select count(*) from public.friendships where requested_by = v_me and status = 'pending') > 100 then
    raise exception 'You have 100 requests waiting. Cancel some first.';
  end if;
  return public.friend_relation(v_to);
end $$;

create or replace function public.respond_friend_request(p_username text, p_accept boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_from uuid;
begin
  if v_me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select id into v_from from public.profiles where lower(username) = lower(btrim(p_username));
  update public.friendships set status = case when p_accept then 'accepted' else 'declined' end, decided_at = now()
   where a = least(v_me, v_from) and b = greatest(v_me, v_from) and status = 'pending' and requested_by = v_from;
  if not found and coalesce(public.friend_relation(v_from), 'none') <> 'friend' then
    raise exception 'That request is no longer waiting';
  end if;
  return public.friend_relation(v_from);
end $$;

-- Cancels a request I sent, or stops being friends. Never touches a request sent to me.
create or replace function public.remove_friend(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_to uuid;
begin
  if v_me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select id into v_to from public.profiles where lower(username) = lower(btrim(p_username));
  delete from public.friendships
   where a = least(v_me, v_to) and b = greatest(v_me, v_to)
     and (status = 'accepted' or (status = 'pending' and requested_by = v_me));
  update public.friendships set withdrawn = true
   where a = least(v_me, v_to) and b = greatest(v_me, v_to) and status = 'declined' and requested_by = v_me;
  return public.friend_relation(v_to);
end $$;

-- My friends, requests to me and requests from me, in one call.
create or replace function public.my_friends()
returns table (relation text, username text, display_name text, home_country text, countries bigint)
language sql stable security definer set search_path = '' as $$
  select r.relation, p.username, coalesce(p.display_name, p.username), p.home_country,
         case when p.show_on_leaderboard then (select count(*) from public.visited v where v.user_id = p.id) end
    from public.friendships f
    join public.profiles p on p.id = case when f.a = auth.uid() then f.b else f.a end
    cross join lateral (select public.friend_relation(p.id) as relation) r
   where auth.uid() in (f.a, f.b) and p.username is not null and not p.hidden and r.relation <> 'none'
   order by case when r.relation = 'in' then f.created_at end, coalesce(p.display_name, p.username)
$$;

create or replace function public.set_flights_visibility(p_value text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if p_value is null or p_value not in ('everyone', 'friends', 'me') then raise exception 'Pick everyone, friends or only me'; end if;
  update public.profiles set flights_visibility = p_value where id = auth.uid();
  return p_value;
end $$;

-- Airports only, in alphabetical order so the order gives nothing away.
create or replace function public.user_flights(p_username text)
returns table (origin text, dest text)
language sql stable security definer set search_path = '' as $$
  select f.origin, f.dest
    from public.profiles p join public.flights f on f.user_id = p.id
   where auth.uid() is not null and lower(p.username) = lower(p_username)
     and public.flights_access(p.id) = 'visible'
     and (f.flown_on is null or f.flown_on < current_date)
   order by f.origin, f.dest
$$;

-- Same as before, plus how we stand and whether their flights are open to me.
drop function if exists public.public_profile(text);
create function public.public_profile(p_username text)
returns table (display_name text, username text, home_country text, countries bigint, codes text[], is_me boolean, relation text, flights text)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.username, p.home_country,
         case when p.show_on_leaderboard and not p.hidden then (select count(*) from public.visited v where v.user_id = p.id) end,
         case when p.show_on_leaderboard and not p.hidden then (select array_agg(v.country order by v.country) from public.visited v where v.user_id = p.id) end,
         p.id = auth.uid(), public.friend_relation(p.id), public.flights_access(p.id)
    from public.profiles p
   where auth.uid() is not null and lower(p.username) = lower(p_username)
$$;

-- Search, plus how we stand and their country count. Typed "_" and "%" are plain characters.
drop function if exists public.find_travelers(text);
create function public.find_travelers(p_q text)
returns table (username text, display_name text, home_country text, relation text, countries bigint)
language sql stable security definer set search_path = '' as $$
  select p.username, p.display_name, p.home_country, public.friend_relation(p.id),
         case when p.show_on_leaderboard then (select count(*) from public.visited v where v.user_id = p.id) end
    from public.profiles p, (select lower(btrim(p_q)) as q) s
   where auth.uid() is not null and p.id <> auth.uid() and p.username is not null and not p.hidden
     and char_length(s.q) >= 2
     and (starts_with(lower(p.username), s.q) or strpos(lower(p.display_name), s.q) > 0)
   order by lower(p.username) = s.q desc, p.username
   limit 8
$$;

-- "Travel friends" when inviting to a trip: people I've shared trips with, and my friends.
create or replace function public.my_travel_friends()
returns table (username text, display_name text, home_country text)
language sql stable security definer set search_path = '' as $$
  select p.username, p.display_name, p.home_country
    from public.profiles p
   where auth.uid() is not null and p.id <> auth.uid() and p.username is not null and not p.hidden
     and (public.friend_relation(p.id) = 'friend'
       or exists (select 1 from public.split_members me join public.split_members o on o.trip_id = me.trip_id
                   where me.user_id = auth.uid() and o.user_id = p.id)
       or exists (select 1 from public.itinerary_members me join public.itinerary_members o on o.itinerary_id = me.itinerary_id
                   where me.user_id = auth.uid() and me.status = 'accepted' and o.user_id = p.id and o.status = 'accepted'))
   order by p.display_name
$$;

revoke execute on function public.friend_relation(uuid), public.flights_access(uuid) from public, anon, authenticated;
revoke execute on function public.send_friend_request(text), public.respond_friend_request(text, boolean), public.remove_friend(text),
  public.my_friends(), public.set_flights_visibility(text), public.user_flights(text), public.public_profile(text),
  public.find_travelers(text), public.my_travel_friends() from public, anon;
grant execute on function public.send_friend_request(text), public.respond_friend_request(text, boolean), public.remove_friend(text),
  public.my_friends(), public.set_flights_visibility(text), public.user_flights(text), public.public_profile(text),
  public.find_travelers(text), public.my_travel_friends() to authenticated;
