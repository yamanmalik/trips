-- Tighten linking: an invite code only ever links its own trip.
-- Cross-trip auto-linking (same participant id in another trip) now only follows
-- links made by the owner (email set by the admin, or the admin's own slot),
-- never links made with an invite code.

alter table public.split_members
  add column if not exists linked_via text check (linked_via in ('email', 'invite', 'owner'));

update public.split_members set linked_via = 'owner' where user_id is not null and linked_via is null;

create or replace function public.split_link_me()
returns setof text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := public.split_my_email();
  r record;
begin
  if v_uid is null then return; end if;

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
            where y.user_id = v_uid and y.linked_via in ('email', 'owner')
         )
       )
     order by m.trip_id, (m.email = v_email) desc nulls last
  loop
    update public.split_members
       set user_id = v_uid, linked_at = now(), linked_via = r.via
     where trip_id = r.trip_id and member_id = r.member_id and user_id is null;
    if found then return next r.trip_id; end if;
  end loop;
end $$;

create or replace function public.split_claim(p_trip text, p_member text, p_code text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if not exists (select 1 from public.split_invites i where i.trip_id = p_trip and i.code = p_code) then
    raise exception 'This invite link is not valid' using errcode = '28000';
  end if;
  if exists (select 1 from public.split_members m where m.trip_id = p_trip and m.user_id = v_uid) then
    raise exception 'You are already in this trip' using errcode = '23505';
  end if;
  update public.split_members m set user_id = v_uid, linked_at = now(), linked_via = 'invite'
   where m.trip_id = p_trip and m.member_id = p_member and m.user_id is null;
  if not found then
    raise exception 'That person has already joined' using errcode = '23505';
  end if;
end $$;

create or replace function public.split_ensure_group(p_trip text, p_title text, p_members jsonb, p_self text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if not public.split_is_admin() then
    raise exception 'Only the trip owner can set up expenses' using errcode = '42501';
  end if;
  if jsonb_typeof(p_members) <> 'array' or jsonb_array_length(p_members) > 30 then
    raise exception 'Bad member list';
  end if;

  insert into public.split_groups (trip_id, title) values (p_trip, p_title)
  on conflict (trip_id) do update set title = excluded.title;

  insert into public.split_invites (trip_id) values (p_trip) on conflict do nothing;

  insert into public.split_members (trip_id, member_id, name, initials)
  select p_trip, e ->> 'id', e ->> 'name', e ->> 'initials'
    from jsonb_array_elements(p_members) e
  on conflict (trip_id, member_id) do update set name = excluded.name, initials = excluded.initials;

  if p_self is not null
     and not exists (select 1 from public.split_members m where m.trip_id = p_trip and m.user_id = v_uid) then
    update public.split_members m set user_id = v_uid, linked_at = now(), linked_via = 'owner'
     where m.trip_id = p_trip and m.member_id = p_self and m.user_id is null;
  end if;
end $$;

-- Admin: issue a new invite code for a trip (the old link stops working).
create or replace function public.split_rotate_invite(p_trip text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not public.split_is_admin() or not public.split_is_member(p_trip) then
    raise exception 'Only the trip owner can do this' using errcode = '42501';
  end if;
  update public.split_invites set code = encode(extensions.gen_random_bytes(12), 'hex')
   where trip_id = p_trip returning code into v_code;
  return v_code;
end $$;

revoke execute on function public.split_rotate_invite(text) from public, anon, authenticated;
grant execute on function public.split_rotate_invite(text) to authenticated;
-- create or replace keeps earlier grants, but be explicit:
revoke execute on function public.split_link_me(), public.split_claim(text, text, text),
  public.split_ensure_group(text, text, jsonb, text) from public, anon;
grant execute on function public.split_link_me(), public.split_claim(text, text, text),
  public.split_ensure_group(text, text, jsonb, text) to authenticated;
