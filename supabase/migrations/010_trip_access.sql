-- Trip creators and access requests (Yaman, Dec 2026).
-- Each trip shows "Created by" with the creator's circle, linking to their profile.
-- People who can see a trip but aren't on it can ask to join; the creator accepts
-- or declines. Accepting adds them to the trip as a new member.

create table if not exists public.trip_creators (
  trip_id    text primary key references public.split_groups (trip_id) on delete cascade,
  user_id    uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.trip_creators enable row level security;   -- read only through the functions below
revoke all on public.trip_creators from anon, authenticated;

-- For now all three trips are Yaman's: the account on each trip's 'yaman' spot.
insert into public.trip_creators (trip_id, user_id)
select g.trip_id, (select m.user_id from public.split_members m where m.trip_id = g.trip_id and m.member_id = 'yaman')
  from public.split_groups g
on conflict (trip_id) do update set user_id = excluded.user_id where public.trip_creators.user_id is null;

create table if not exists public.trip_access_requests (
  id         bigint generated always as identity primary key,
  trip_id    text not null references public.split_groups (trip_id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (trip_id, user_id)
);
alter table public.trip_access_requests enable row level security;
revoke all on public.trip_access_requests from anon, authenticated;

alter table public.split_members drop constraint if exists split_members_linked_via_check;
alter table public.split_members
  add constraint split_members_linked_via_check check (linked_via in ('email', 'invite', 'owner', 'name', 'admin', 'request'));

-- Who made each trip: name, username and home flag only.
create or replace function public.trip_creators_list()
returns table (trip_id text, display_name text, username text, home_country text)
language sql stable security definer set search_path = '' as $$
  select c.trip_id, p.display_name, p.username, p.home_country
    from public.trip_creators c join public.profiles p on p.id = c.user_id
$$;
revoke execute on function public.trip_creators_list() from public;
grant execute on function public.trip_creators_list() to anon, authenticated;

-- Someone's public profile by username (signed-in people only). Countries only if they're on the leaderboard.
create or replace function public.public_profile(p_username text)
returns table (display_name text, username text, home_country text, countries bigint, codes text[], is_me boolean)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.username, p.home_country,
         case when p.show_on_leaderboard and not p.hidden then (select count(*) from public.visited v where v.user_id = p.id) end,
         case when p.show_on_leaderboard and not p.hidden then (select array_agg(v.country order by v.country) from public.visited v where v.user_id = p.id) end,
         p.id = auth.uid()
    from public.profiles p
   where auth.uid() is not null and lower(p.username) = lower(p_username)
$$;
revoke execute on function public.public_profile(text) from public, anon;
grant execute on function public.public_profile(text) to authenticated;

create or replace function public.request_trip_access(p_trip text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_status text;
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.split_groups where trip_id = p_trip) then raise exception 'No such trip'; end if;
  if exists (select 1 from public.split_members where trip_id = p_trip and user_id = v_uid) then return 'member'; end if;
  insert into public.trip_access_requests as r (trip_id, user_id) values (p_trip, v_uid)
  on conflict (trip_id, user_id) do update
     set status = 'pending', created_at = now(), decided_at = null
   where r.status = 'declined' and r.decided_at < now() - interval '1 day'
  returning status into v_status;
  return coalesce(v_status, (select status from public.trip_access_requests where trip_id = p_trip and user_id = v_uid));
end $$;

create or replace function public.my_trip_requests()
returns table (trip_id text, status text)
language sql stable security definer set search_path = '' as $$
  select r.trip_id, r.status from public.trip_access_requests r where r.user_id = auth.uid()
$$;

-- Pending requests for trips I created.
create or replace function public.requests_for_my_trips()
returns table (id bigint, trip_id text, display_name text, username text, home_country text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.trip_id, coalesce(p.display_name, p.username, 'Someone'), p.username, p.home_country, r.created_at
    from public.trip_access_requests r
    join public.trip_creators c on c.trip_id = r.trip_id and c.user_id = auth.uid()
    left join public.profiles p on p.id = r.user_id
   where r.status = 'pending'
   order by r.created_at
$$;

create or replace function public.respond_trip_request(p_id bigint, p_accept boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare r record; v_name text; v_member text;
begin
  select q.* into r from public.trip_access_requests q
    join public.trip_creators c on c.trip_id = q.trip_id and c.user_id = auth.uid()
   where q.id = p_id and q.status = 'pending';
  if not found then raise exception 'Only the trip owner can answer this request' using errcode = '42501'; end if;
  update public.trip_access_requests set status = case when p_accept then 'accepted' else 'declined' end, decided_at = now() where id = p_id;
  if p_accept and not exists (select 1 from public.split_members where trip_id = r.trip_id and user_id = r.user_id) then
    select coalesce(nullif(btrim(display_name), ''), username, 'Guest') into v_name from public.profiles where id = r.user_id;
    v_member := 'guest-' || left(replace(r.user_id::text, '-', ''), 12);
    insert into public.split_members (trip_id, member_id, name, initials, user_id, linked_at, linked_via)
    values (r.trip_id, v_member, left(coalesce(v_name, 'Guest'), 80),
            coalesce(nullif(upper(left(regexp_replace(initcap(coalesce(v_name, 'G')), '[^A-Z]', '', 'g'), 2)), ''), 'G'),
            r.user_id, now(), 'request')
    on conflict (trip_id, member_id) do update set user_id = excluded.user_id, linked_at = now(), linked_via = 'request';
  end if;
  return case when p_accept then 'accepted' else 'declined' end;
end $$;

revoke execute on function public.request_trip_access(text), public.my_trip_requests(), public.requests_for_my_trips(),
  public.respond_trip_request(bigint, boolean) from public, anon;
grant execute on function public.request_trip_access(text), public.my_trip_requests(), public.requests_for_my_trips(),
  public.respond_trip_request(bigint, boolean) to authenticated;
