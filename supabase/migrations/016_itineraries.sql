-- Trips anyone can make (Yaman, Dec 2026): pick a country, cities in order, dates with
-- at least one night per city, airports in and out, then plan each day and invite people.
-- Invites work like access requests turned around: the invitee sees it on their profile
-- and accepts or ignores it on the trip page. Day plans unlock after they accept.
-- New tables only; nothing existing is changed.

create table if not exists public.itineraries (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null references auth.users (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 60),
  country     text not null references public.countries (code),
  start_date  date not null,
  end_date    date not null,
  stops       jsonb not null,             -- [{ "city": "Shanghai", "nights": 3 }, ...] in route order
  fly_in      text check (fly_in ~ '^[A-Z]{3}$'),
  fly_out     text check (fly_out ~ '^[A-Z]{3}$'),
  not_flying  boolean not null default false,
  cover       jsonb,                      -- a Pexels photo: url, thumb, color, photographer, photographer_url, pexels_url
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (end_date > start_date and end_date - start_date <= 120)
);

create table if not exists public.itinerary_members (
  itinerary_id uuid not null references public.itineraries (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'member')),
  status       text not null default 'invited' check (status in ('invited', 'accepted', 'ignored')),
  invited_by   uuid references auth.users (id) on delete set null,
  home_airport text check (home_airport ~ '^[A-Z]{3}$'),
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  primary key (itinerary_id, user_id)
);
create index if not exists itinerary_members_user on public.itinerary_members (user_id);

create table if not exists public.itinerary_entries (
  id           bigint generated always as identity primary key,
  itinerary_id uuid not null references public.itineraries (id) on delete cascade,
  day          date not null,
  kind         text not null check (kind in ('sunrise', 'breakfast', 'activity', 'lunch', 'photo', 'sunset', 'dinner', 'custom')),
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  at           time,
  place        text check (place is null or char_length(place) <= 120),
  note         text check (note is null or char_length(note) <= 500),
  created_by   uuid default auth.uid() references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists itinerary_entries_trip on public.itinerary_entries (itinerary_id, day);

-- One shareable link per trip, for people not on TripPlanner yet.
create table if not exists public.itinerary_links (
  token        text primary key default encode(extensions.gen_random_bytes(12), 'hex'),
  itinerary_id uuid not null unique references public.itineraries (id) on delete cascade,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);

alter table public.itineraries enable row level security;
alter table public.itinerary_members enable row level security;
alter table public.itinerary_entries enable row level security;
alter table public.itinerary_links enable row level security;
revoke all on public.itineraries, public.itinerary_members, public.itinerary_entries, public.itinerary_links from anon, authenticated;

-- Am I on this trip? Invited people count for the preview; plans need 'accepted'.
create or replace function public.itin_role(p_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select status from public.itinerary_members where itinerary_id = p_id and user_id = auth.uid()
$$;
revoke execute on function public.itin_role(uuid) from public, anon;
grant execute on function public.itin_role(uuid) to authenticated;

grant select on public.itineraries to authenticated;
drop policy if exists itin_read on public.itineraries;
create policy itin_read on public.itineraries for select to authenticated
  using (public.itin_role(id) in ('invited', 'accepted'));

grant select, insert, update, delete on public.itinerary_entries to authenticated;
drop policy if exists entries_read on public.itinerary_entries;
create policy entries_read on public.itinerary_entries for select to authenticated using (public.itin_role(itinerary_id) = 'accepted');
drop policy if exists entries_add on public.itinerary_entries;
create policy entries_add on public.itinerary_entries for insert to authenticated
  with check (public.itin_role(itinerary_id) = 'accepted' and created_by = auth.uid());
drop policy if exists entries_edit on public.itinerary_entries;
create policy entries_edit on public.itinerary_entries for update to authenticated
  using (public.itin_role(itinerary_id) = 'accepted') with check (public.itin_role(itinerary_id) = 'accepted');
drop policy if exists entries_del on public.itinerary_entries;
create policy entries_del on public.itinerary_entries for delete to authenticated using (public.itin_role(itinerary_id) = 'accepted');
-- Entries stay on their trip and keep who wrote them.
revoke update on public.itinerary_entries from authenticated;
grant update (day, kind, name, at, place, note) on public.itinerary_entries to authenticated;

-- An entry's day must fall inside the trip.
create or replace function public.itin_entry_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  select start_date, end_date into t from public.itineraries where id = new.itinerary_id;
  if new.day < t.start_date or new.day > t.end_date then raise exception 'That day is outside the trip'; end if;
  new.name := btrim(new.name);
  new.place := nullif(btrim(coalesce(new.place, '')), '');
  new.note := nullif(btrim(coalesce(new.note, '')), '');
  return new;
end $$;
drop trigger if exists itin_entry_check on public.itinerary_entries;
create trigger itin_entry_check before insert or update on public.itinerary_entries
  for each row execute function public.itin_entry_check();

-- Route, dates and cover, checked in one place. Every city gets at least one night,
-- and the nights add up to the trip's length.
create or replace function public.itin_validate(p jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare s jsonb; total int := 0; n int; c text;
begin
  if jsonb_typeof(p->'stops') <> 'array' or jsonb_array_length(p->'stops') not between 1 and 20 then
    raise exception 'Pick between 1 and 20 cities';
  end if;
  for s in select * from jsonb_array_elements(p->'stops') loop
    c := btrim(coalesce(s->>'city', ''));
    if char_length(c) not between 1 and 60 or c !~ '^[[:alpha:]][[:alpha:][:space:].,''’()-]*$' then raise exception 'Check the city names'; end if;
    n := (s->>'nights')::int;
    if n is null or n < 1 then raise exception 'Every city needs at least 1 night'; end if;
    total := total + n;
  end loop;
  if total <> ((p->>'end_date')::date - (p->>'start_date')::date) then
    raise exception 'The nights in each city must add up to the trip dates';
  end if;
  if p->'cover' is not null and jsonb_typeof(p->'cover') = 'object'
     and coalesce(p->'cover'->>'url', '') !~ '^https://images\.pexels\.com/' then
    raise exception 'Cover photos come from Pexels';
  end if;
end $$;

create or replace function public.itin_clean_stops(p jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('city', btrim(s->>'city'), 'nights', (s->>'nights')::int) order by o), '[]'::jsonb)
    from jsonb_array_elements(p) with ordinality as x(s, o)
$$;

create or replace function public.itin_clean_cover(p jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when p is null or jsonb_typeof(p) <> 'object' then null else jsonb_strip_nulls(jsonb_build_object(
    'url', left(p->>'url', 400), 'thumb', left(p->>'thumb', 400), 'color', left(p->>'color', 9),
    'photographer', left(p->>'photographer', 80), 'photographer_url', left(p->>'photographer_url', 300),
    'pexels_url', left(p->>'pexels_url', 300))) end
$$;

create or replace function public.create_itinerary(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.itineraries where owner = v_uid) >= 50 then raise exception 'You have made a lot of trips. Delete one first.'; end if;
  perform public.itin_validate(p);
  insert into public.itineraries (owner, title, country, start_date, end_date, stops, fly_in, fly_out, not_flying, cover)
  values (v_uid, btrim(p->>'title'), upper(p->>'country'), (p->>'start_date')::date, (p->>'end_date')::date,
          public.itin_clean_stops(p->'stops'),
          case when coalesce((p->>'not_flying')::boolean, false) then null else nullif(upper(p->>'fly_in'), '') end,
          case when coalesce((p->>'not_flying')::boolean, false) then null else nullif(upper(p->>'fly_out'), '') end,
          coalesce((p->>'not_flying')::boolean, false), public.itin_clean_cover(p->'cover'))
  returning id into v_id;
  insert into public.itinerary_members (itinerary_id, user_id, role, status, decided_at, home_airport)
  values (v_id, v_uid, 'owner', 'accepted', now(), nullif(upper(p->>'home_airport'), ''));
  return v_id;
end $$;

-- The owner changes the route, dates, airports or cover. Entries outside new dates are removed.
create or replace function public.update_itinerary(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare cur public.itineraries; merged jsonb;
begin
  select * into cur from public.itineraries where id = p_id and owner = auth.uid();
  if not found then raise exception 'Only the person who made this trip can change it' using errcode = '42501'; end if;
  merged := jsonb_build_object('title', cur.title, 'country', cur.country, 'start_date', cur.start_date, 'end_date', cur.end_date,
    'stops', cur.stops, 'fly_in', cur.fly_in, 'fly_out', cur.fly_out, 'not_flying', cur.not_flying, 'cover', cur.cover) || p;
  perform public.itin_validate(merged);
  update public.itineraries set
    title = btrim(merged->>'title'), country = upper(merged->>'country'),
    start_date = (merged->>'start_date')::date, end_date = (merged->>'end_date')::date,
    stops = public.itin_clean_stops(merged->'stops'),
    not_flying = coalesce((merged->>'not_flying')::boolean, false),
    fly_in = case when coalesce((merged->>'not_flying')::boolean, false) then null else nullif(upper(merged->>'fly_in'), '') end,
    fly_out = case when coalesce((merged->>'not_flying')::boolean, false) then null else nullif(upper(merged->>'fly_out'), '') end,
    cover = public.itin_clean_cover(merged->'cover'), updated_at = now()
   where id = p_id;
  delete from public.itinerary_entries where itinerary_id = p_id
     and (day < (merged->>'start_date')::date or day > (merged->>'end_date')::date);
end $$;

create or replace function public.delete_itinerary(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.itineraries where id = p_id and owner = auth.uid();
  if not found then raise exception 'Only the person who made this trip can delete it' using errcode = '42501'; end if;
end $$;

-- Everyone on a trip (and who's invited), for people on it.
create or replace function public.itinerary_people(p_id uuid)
returns table (user_id uuid, display_name text, username text, home_country text, role text, status text, home_airport text, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select m.user_id, coalesce(p.display_name, p.username, 'Traveler'), p.username, p.home_country, m.role, m.status, m.home_airport, m.user_id = auth.uid()
    from public.itinerary_members m left join public.profiles p on p.id = m.user_id
   where m.itinerary_id = p_id and public.itin_role(p_id) in ('invited', 'accepted')
     and (m.status <> 'ignored' or m.user_id = auth.uid() or exists (select 1 from public.itineraries i where i.id = p_id and i.owner = auth.uid()))
   order by m.role = 'owner' desc, m.status = 'accepted' desc, m.created_at
$$;

-- Find people to invite by username or name. Signed-in only; no emails.
create or replace function public.find_travelers(p_q text)
returns table (username text, display_name text, home_country text)
language sql stable security definer set search_path = '' as $$
  select p.username, p.display_name, p.home_country
    from public.profiles p
   where auth.uid() is not null and p.id <> auth.uid() and p.username is not null and not p.hidden
     and char_length(btrim(p_q)) >= 2
     and (lower(p.username) like lower(btrim(p_q)) || '%' or lower(p.display_name) like '%' || lower(btrim(p_q)) || '%')
   order by lower(p.username) = lower(btrim(p_q)) desc, p.username
   limit 8
$$;

-- People I've shared trips with, for the "Travel friends" row.
create or replace function public.my_travel_friends()
returns table (username text, display_name text, home_country text)
language sql stable security definer set search_path = '' as $$
  select distinct on (p.id) p.username, p.display_name, p.home_country
    from public.split_members me
    join public.split_members o on o.trip_id = me.trip_id and o.user_id is not null and o.user_id <> me.user_id
    join public.profiles p on p.id = o.user_id
   where me.user_id = auth.uid() and p.username is not null and not p.hidden
  union
  select distinct on (p.id) p.username, p.display_name, p.home_country
    from public.itinerary_members me
    join public.itinerary_members o on o.itinerary_id = me.itinerary_id and o.user_id <> me.user_id and o.status = 'accepted'
    join public.profiles p on p.id = o.user_id
   where me.user_id = auth.uid() and me.status = 'accepted' and p.username is not null and not p.hidden
$$;

-- People on the trip invite others by username. Inviting again nudges (and re-asks after Ignore).
create or replace function public.invite_to_itinerary(p_id uuid, p_usernames text[])
returns int language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); n int := 0; u text; v_target uuid;
begin
  if coalesce(public.itin_role(p_id), '') <> 'accepted' then raise exception 'Only people on this trip can invite' using errcode = '42501'; end if;
  if coalesce(array_length(p_usernames, 1), 0) > 20 then raise exception 'Invite up to 20 people at a time'; end if;
  if (select count(*) from public.itinerary_members where itinerary_id = p_id) >= 40 then raise exception 'This trip is full'; end if;
  foreach u in array coalesce(p_usernames, '{}') loop
    select id into v_target from public.profiles where lower(username) = lower(btrim(u)) and not hidden;
    continue when v_target is null or v_target = v_uid;
    insert into public.itinerary_members as m (itinerary_id, user_id, role, status, invited_by)
    values (p_id, v_target, 'member', 'invited', v_uid)
    on conflict (itinerary_id, user_id) do update
       set status = 'invited', created_at = now(), invited_by = v_uid, decided_at = null
     where m.status <> 'accepted';
    n := n + 1;
  end loop;
  return n;
end $$;

-- The owner takes back an invite (not the owner themselves).
create or replace function public.uninvite_from_itinerary(p_id uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.itineraries where id = p_id and owner = auth.uid()) then
    raise exception 'Only the person who made this trip can remove people' using errcode = '42501';
  end if;
  delete from public.itinerary_members where itinerary_id = p_id and user_id = p_user and role <> 'owner';
end $$;

-- Trips I've been invited to, for the profile bell.
create or replace function public.my_itinerary_invites()
returns table (itinerary_id uuid, title text, country text, start_date date, end_date date, stops jsonb, cover jsonb,
               inviter_name text, inviter_username text, invited_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.title, i.country, i.start_date, i.end_date, i.stops, i.cover,
         coalesce(p.display_name, p.username, 'Someone'), p.username, m.created_at
    from public.itinerary_members m
    join public.itineraries i on i.id = m.itinerary_id
    left join public.profiles p on p.id = m.invited_by
   where m.user_id = auth.uid() and m.status = 'invited'
   order by m.created_at desc
$$;

create or replace function public.respond_itinerary_invite(p_id uuid, p_accept boolean, p_home_airport text default null)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if p_home_airport is not null and p_home_airport !~ '^[A-Za-z]{3}$' then raise exception 'Pick an airport'; end if;
  update public.itinerary_members
     set status = case when p_accept then 'accepted' else 'ignored' end, decided_at = now(),
         home_airport = coalesce(upper(p_home_airport), home_airport)
   where itinerary_id = p_id and user_id = auth.uid() and role <> 'owner' and status in ('invited', 'ignored');
  if not found then raise exception 'No invite to answer' using errcode = '42501'; end if;
  return case when p_accept then 'accepted' else 'ignored' end;
end $$;

create or replace function public.set_itinerary_home_airport(p_id uuid, p_code text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_code is not null and p_code !~ '^[A-Za-z]{3}$' then raise exception 'Pick an airport'; end if;
  update public.itinerary_members set home_airport = upper(p_code) where itinerary_id = p_id and user_id = auth.uid() and status = 'accepted';
end $$;

create or replace function public.leave_itinerary(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.itinerary_members where itinerary_id = p_id and user_id = auth.uid() and role <> 'owner';
end $$;

-- The trip's invite link token (made the first time someone on the trip asks).
create or replace function public.itinerary_link(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if coalesce(public.itin_role(p_id), '') <> 'accepted' then raise exception 'Only people on this trip can share it' using errcode = '42501'; end if;
  insert into public.itinerary_links (itinerary_id, created_by) values (p_id, auth.uid()) on conflict (itinerary_id) do nothing;
  select token into t from public.itinerary_links where itinerary_id = p_id;
  return t;
end $$;

-- Opening an invite link adds you to the trip (you chose to open it).
create or replace function public.join_itinerary_link(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_by uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select itinerary_id, created_by into v_id, v_by from public.itinerary_links where token = p_token;
  if v_id is null then raise exception 'This invite link no longer works'; end if;
  if (select count(*) from public.itinerary_members where itinerary_id = v_id) >= 40 then raise exception 'This trip is full'; end if;
  insert into public.itinerary_members as m (itinerary_id, user_id, role, status, invited_by, decided_at)
  values (v_id, auth.uid(), 'member', 'accepted', v_by, now())
  on conflict (itinerary_id, user_id) do update set status = 'accepted', decided_at = now() where m.status <> 'accepted';
  return v_id;
end $$;

revoke execute on function public.itin_validate(jsonb), public.itin_clean_stops(jsonb), public.itin_clean_cover(jsonb),
  public.itin_entry_check() from public, anon, authenticated;
revoke execute on function public.create_itinerary(jsonb), public.update_itinerary(uuid, jsonb), public.delete_itinerary(uuid),
  public.itinerary_people(uuid), public.find_travelers(text), public.my_travel_friends(),
  public.invite_to_itinerary(uuid, text[]), public.uninvite_from_itinerary(uuid, uuid), public.my_itinerary_invites(),
  public.respond_itinerary_invite(uuid, boolean, text), public.set_itinerary_home_airport(uuid, text),
  public.leave_itinerary(uuid), public.itinerary_link(uuid), public.join_itinerary_link(text) from public, anon;
grant execute on function public.create_itinerary(jsonb), public.update_itinerary(uuid, jsonb), public.delete_itinerary(uuid),
  public.itinerary_people(uuid), public.find_travelers(text), public.my_travel_friends(),
  public.invite_to_itinerary(uuid, text[]), public.uninvite_from_itinerary(uuid, uuid), public.my_itinerary_invites(),
  public.respond_itinerary_invite(uuid, boolean, text), public.set_itinerary_home_airport(uuid, text),
  public.leave_itinerary(uuid), public.itinerary_link(uuid), public.join_itinerary_link(text) to authenticated;
