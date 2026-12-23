-- Expense tracking on trips people make themselves (Yaman, Dec 2026).
-- It's a choice when the trip is set up. Off: nothing is written to the expense tables.
-- On: the trip gets its own expense group in the same split_ tables the built-in trips
-- use (trip_id = the itinerary's id), so balances, splits and settling up work the same.
-- Whoever accepts the trip invite is in its expenses automatically; whoever leaves loses
-- access, but stays in the history if money was recorded for them, so balances still add up.
-- Only adds things: no existing trip, member or expense is changed.

alter table public.itineraries add column if not exists expenses boolean not null default false;
alter table public.split_groups add column if not exists itinerary_id uuid unique
  references public.itineraries (id) on delete cascade;

alter table public.split_members drop constraint if exists split_members_linked_via_check;
alter table public.split_members
  add constraint split_members_linked_via_check
  check (linked_via in ('email', 'invite', 'owner', 'name', 'admin', 'request', 'itinerary'));

-- ---------------------------------------------------------------- members

-- Put one person on a made trip into its expenses.
create or replace function public.itin_split_add(p_id uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  select left(coalesce(nullif(btrim(p.display_name), ''), p.username, 'Traveler'), 80) into v_name
    from public.profiles p where p.id = p_user;
  v_name := coalesce(v_name, 'Traveler');
  insert into public.split_members (trip_id, member_id, name, initials, user_id, linked_at, linked_via)
  values (p_id::text, 'u-' || replace(p_user::text, '-', ''), v_name,
          upper(left(split_part(v_name, ' ', 1), 1) || left(split_part(v_name, ' ', 2), 1)), p_user, now(), 'itinerary')
  on conflict (trip_id, member_id) do update
     set user_id = excluded.user_id, name = excluded.name, initials = excluded.initials,
         linked_at = now(), linked_via = 'itinerary';
end $$;

-- Follow the trip's people: accepting adds you, leaving takes you out.
create or replace function public.itin_split_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := coalesce(new.itinerary_id, old.itinerary_id);
  v_user uuid := coalesce(new.user_id, old.user_id);
  v_member text := 'u-' || replace(coalesce(new.user_id, old.user_id)::text, '-', '');
begin
  -- Waits for set_itinerary_expenses() if it's running, so nobody is missed.
  perform 1 from public.itineraries where id = v_id for key share;
  if not found then return null; end if;  -- the whole trip is being deleted
  if not exists (select 1 from public.split_groups where itinerary_id = v_id) then return null; end if;

  if tg_op <> 'DELETE' and new.status = 'accepted' then
    perform public.itin_split_add(v_id, v_user);
  else
    delete from public.split_members m
     where m.trip_id = v_id::text and m.member_id = v_member
       and not exists (select 1 from public.split_expenses e where e.trip_id = m.trip_id and e.paid_by = m.member_id)
       and not exists (select 1 from public.split_shares s where s.trip_id = m.trip_id and s.member_id = m.member_id);
    update public.split_members set user_id = null, linked_at = null, linked_via = null
     where trip_id = v_id::text and member_id = v_member;
  end if;
  return null;
end $$;
drop trigger if exists itin_split_sync on public.itinerary_members;
create trigger itin_split_sync after insert or delete or update of status on public.itinerary_members
  for each row execute function public.itin_split_sync();

-- A changed display name shows in made trips' expenses too.
create or replace function public.itin_split_rename()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.split_members
     set name = new.display_name,
         initials = upper(left(split_part(new.display_name, ' ', 1), 1) || left(split_part(new.display_name, ' ', 2), 1))
   where user_id = new.id and linked_via = 'itinerary';
  return null;
end $$;
drop trigger if exists itin_split_rename on public.profiles;
create trigger itin_split_rename after update of display_name on public.profiles
  for each row when (new.display_name is distinct from old.display_name and btrim(new.display_name) <> '')
  execute function public.itin_split_rename();

-- Deleting a made trip deletes its expenses first, then the cascade removes the rest.
create or replace function public.itin_split_drop()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.split_expenses where trip_id = old.id::text;
  return old;
end $$;
drop trigger if exists itin_split_drop on public.itineraries;
create trigger itin_split_drop before delete on public.itineraries
  for each row execute function public.itin_split_drop();

-- ---------------------------------------------------------------- on and off

-- The trip's maker turns expenses on (any time), or off again while nothing is recorded.
create or replace function public.set_itinerary_expenses(p_id uuid, p_on boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_title text; m record;
begin
  select title into v_title from public.itineraries where id = p_id and owner = auth.uid() for update;
  if not found then raise exception 'Only the person who made this trip can change this' using errcode = '42501'; end if;
  if p_on then
    insert into public.split_groups (trip_id, title, itinerary_id) values (p_id::text, v_title, p_id) on conflict (trip_id) do nothing;
    for m in select user_id from public.itinerary_members where itinerary_id = p_id and status = 'accepted' loop
      perform public.itin_split_add(p_id, m.user_id);
    end loop;
  else
    -- Blocks new expenses while we check there are none.
    perform 1 from public.split_groups where itinerary_id = p_id for update;
    if exists (select 1 from public.split_expenses where trip_id = p_id::text) then
      raise exception 'This trip has expenses. Delete them first to turn tracking off.';
    end if;
    delete from public.split_groups where itinerary_id = p_id;
  end if;
  update public.itineraries set expenses = coalesce(p_on, false) where id = p_id;
  return coalesce(p_on, false);
end $$;

-- Same as before, plus the expenses choice.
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
  if coalesce((p->>'expenses')::boolean, false) then perform public.set_itinerary_expenses(v_id, true); end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------- name matching stays out

-- Same as before, except that made trips are skipped: only an accepted invite gets
-- someone into those, never a matching name or email.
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
       and not exists (select 1 from public.split_groups g where g.trip_id = m.trip_id and g.itinerary_id is not null)
       and not exists (select 1 from public.split_members x where x.trip_id = m.trip_id and x.user_id = v_uid)
       and (
         (v_email is not null and m.email = v_email)
         or (m.email is null and m.member_id in (
           select y.member_id from public.split_members y
            where y.user_id = v_uid and y.linked_via in ('email', 'owner', 'admin')
         ))
       )
     order by m.trip_id, (m.email = v_email) desc nulls last
  loop
    update public.split_members
       set user_id = v_uid, linked_at = now(), linked_via = r.via
     where trip_id = r.trip_id and member_id = r.member_id and user_id is null;
    if found then return next r.trip_id; end if;
  end loop;

  -- 2. First name matches exactly one participant of a trip, that participant
  --    hasn't joined yet, and the owner hasn't reserved them for an email.
  if v_name is not null then
    for r in
      select m.trip_id, min(m.member_id) as member_id
        from public.split_members m
       where split_part(public.split_norm(m.name), ' ', 1) = split_part(v_name, ' ', 1)
         and not exists (select 1 from public.split_groups g where g.trip_id = m.trip_id and g.itinerary_id is not null)
         and not exists (select 1 from public.split_members x where x.trip_id = m.trip_id and x.user_id = v_uid)
       group by m.trip_id
      having count(*) = 1 and bool_and(m.user_id is null) and bool_and(m.email is null)
    loop
      update public.split_members
         set user_id = v_uid, linked_at = now(), linked_via = 'name'
       where trip_id = r.trip_id and member_id = r.member_id and user_id is null and email is null;
      if found then return next r.trip_id; end if;
    end loop;
  end if;
end $$;

revoke execute on function public.itin_split_add(uuid, uuid), public.itin_split_sync(), public.itin_split_rename(), public.itin_split_drop()
  from public, anon, authenticated;
revoke execute on function public.set_itinerary_expenses(uuid, boolean), public.create_itinerary(jsonb), public.split_link_me() from public, anon;
grant execute on function public.set_itinerary_expenses(uuid, boolean), public.create_itinerary(jsonb), public.split_link_me() to authenticated;
