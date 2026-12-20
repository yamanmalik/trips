-- Match email sign-ups to trips by name too, and match on first name.
--
-- Yaman's call (Dec 2026): people who sign up with email and a name like "Fehaan"
-- or "Abdullah Rehman" join the trips where that first name is listed, the same
-- way Google accounts do. Names are not verified, so this stays first come, first
-- served: a taken slot is never reassigned, and the owner can unlink a wrong match.
-- Email accounts must confirm their address before their name is used.

create or replace function public.split_my_name()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select public.split_norm(coalesce(i.identity_data ->> 'full_name', i.identity_data ->> 'name'))
       from auth.identities i
      where i.user_id = auth.uid() and i.provider = 'google'
      order by i.created_at
      limit 1),
    (select public.split_norm(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'))
       from auth.users u
      where u.id = auth.uid() and u.email_confirmed_at is not null)
  )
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

  -- 2. First name (Google name, or the name given at email sign-up) matches exactly
  --    one participant of a trip, and that participant hasn't joined yet.
  if v_name is not null then
    for r in
      select m.trip_id, min(m.member_id) as member_id
        from public.split_members m
       where split_part(public.split_norm(m.name), ' ', 1) = split_part(v_name, ' ', 1)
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

revoke execute on function public.split_my_name(), public.split_link_me() from public, anon;
grant execute on function public.split_my_name(), public.split_link_me() to authenticated;
