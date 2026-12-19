-- Sign in on the home page and match people to trips by their Google name.
--
-- When someone signs in, split_link_me() links them to every trip where exactly
-- one not-yet-joined participant has the same name as their Google account
-- (case and spacing ignored). A Google name can be edited, so this is a
-- convenience, first come first served: once a slot is taken nobody else can
-- take it, and the owner can unlink a wrong match and link the right account.
--
-- Everyone who signs in is remembered in split_people (private: only the owner
-- sees it, through split_people_for) so the owner can link someone whose Google
-- name doesn't match.

create table if not exists public.split_people (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  email     text,
  full_name text,
  seen_at   timestamptz not null default now()
);
alter table public.split_people enable row level security;
revoke all on public.split_people from anon, authenticated;

alter table public.split_members drop constraint if exists split_members_linked_via_check;
alter table public.split_members
  add constraint split_members_linked_via_check check (linked_via in ('email', 'invite', 'owner', 'name', 'admin'));

create or replace function public.split_norm(t text)
returns text language sql immutable set search_path = '' as $$
  select nullif(lower(regexp_replace(trim(coalesce(t, '')), '\s+', ' ', 'g')), '')
$$;

create or replace function public.split_my_name()
returns text language sql stable security invoker set search_path = '' as $$
  select public.split_norm(coalesce(
    auth.jwt() -> 'user_metadata' ->> 'full_name',
    auth.jwt() -> 'user_metadata' ->> 'name'
  ))
$$;

create or replace function public.split_link_me()
returns setof text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := public.split_my_email();
  v_name text := public.split_my_name();
  r record;
begin
  if v_uid is null then return; end if;

  insert into public.split_people (user_id, email, full_name, seen_at)
  values (v_uid, v_email, left(coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', auth.jwt() -> 'user_metadata' ->> 'name'), 120), now())
  on conflict (user_id) do update set email = excluded.email, full_name = excluded.full_name, seen_at = now();

  -- 1. Email set by the owner, or the same participant the owner already linked elsewhere.
  for r in
    select distinct on (m.trip_id) m.trip_id, m.member_id,
           case when v_email is not null and m.email = v_email then 'email' else 'owner' end as via
      from public.split_members m
     where m.user_id is null
       and not exists (select 1 from public.split_members x where x.trip_id = m.trip_id and x.user_id = v_uid)
       and (
         (v_email is not null and m.email = v_email)
         or m.member_id in (
           select y.member_id from public.split_members y
            where y.user_id = v_uid and y.linked_via in ('email', 'owner', 'admin')
         )
       )
     order by m.trip_id, (m.email = v_email) desc nulls last
  loop
    update public.split_members
       set user_id = v_uid, linked_at = now(), linked_via = r.via
     where trip_id = r.trip_id and member_id = r.member_id and user_id is null;
    if found then return next r.trip_id; end if;
  end loop;

  -- 2. Google name matches exactly one open participant of a trip.
  if v_name is not null then
    for r in
      select m.trip_id, min(m.member_id) as member_id
        from public.split_members m
       where public.split_norm(m.name) = v_name
         and not exists (select 1 from public.split_members x where x.trip_id = m.trip_id and x.user_id = v_uid)
       group by m.trip_id
      having count(*) = 1 and bool_and(m.user_id is null)
    loop
      update public.split_members
         set user_id = v_uid, linked_at = now(), linked_via = 'name'
       where trip_id = r.trip_id and member_id = r.member_id and user_id is null;
      if found then return next r.trip_id; end if;
    end loop;
  end if;
end $$;

-- Owner: people who have signed in but aren't on this trip yet.
create or replace function public.split_people_for(p_trip text)
returns table (user_id uuid, email text, full_name text, seen_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.email, p.full_name, p.seen_at
    from public.split_people p
   where public.split_is_admin() and public.split_is_member(p_trip)
     and not exists (select 1 from public.split_members m where m.trip_id = p_trip and m.user_id = p.user_id)
   order by p.seen_at desc
   limit 50
$$;

-- Owner: link a signed-in account to a participant.
create or replace function public.split_admin_link(p_trip text, p_member text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.split_is_admin() or not public.split_is_member(p_trip) then
    raise exception 'Only the trip owner can do this' using errcode = '42501';
  end if;
  if not exists (select 1 from public.split_people p where p.user_id = p_user) then
    raise exception 'That person has not signed in yet';
  end if;
  if exists (select 1 from public.split_members m where m.trip_id = p_trip and m.user_id = p_user) then
    raise exception 'That account is already on this trip';
  end if;
  update public.split_members set user_id = p_user, linked_at = now(), linked_via = 'admin'
   where trip_id = p_trip and member_id = p_member and user_id is null;
  if not found then raise exception 'That person is already linked'; end if;
end $$;

create or replace function public.split_unlink(p_trip text, p_member text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.split_is_admin() or not public.split_is_member(p_trip) then
    raise exception 'Only the trip owner can do this' using errcode = '42501';
  end if;
  update public.split_members set user_id = null, linked_at = null, linked_via = null
   where trip_id = p_trip and member_id = p_member and user_id is distinct from auth.uid();
end $$;

-- So the home page can ask which trips the caller is on, and whether they're the owner.
create or replace function public.split_my_trips()
returns table (trip_id text, member_id text)
language sql stable security definer set search_path = '' as $$
  select m.trip_id, m.member_id from public.split_members m where m.user_id = auth.uid()
$$;

revoke execute on function public.split_norm(text), public.split_my_name(), public.split_people_for(text),
  public.split_admin_link(text, text, uuid), public.split_my_trips(), public.split_link_me(), public.split_unlink(text, text)
  from public, anon, authenticated;
grant execute on function public.split_norm(text), public.split_my_name(), public.split_people_for(text),
  public.split_admin_link(text, text, uuid), public.split_my_trips(), public.split_link_me(), public.split_unlink(text, text)
  to authenticated;
