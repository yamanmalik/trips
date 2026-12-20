-- Security hardening before the leaderboard is shared more widely (Dec 2026).
--
-- 1. The name used to match an email sign-up to a trip is the one typed at
--    sign-up, saved once in profiles.signup_name. Before, it came from
--    user_metadata, which a signed-in user can change at any time, so one
--    account could rename itself and grab open slots in every trip.
-- 2. A participant whose email the owner has set is reserved for that email:
--    nobody can take it by name.
-- 3. Display names can't hold control or invisible characters (zero-width,
--    right-to-left overrides), which can be used to fake someone else's name.
-- 4. Expenses and shares are written only through split_save_expense(), which
--    checks membership and that the shares add up. Members could previously
--    insert or update rows directly and skip that check.

-- ---------------------------------------------------------------- 1. sign-up name

alter table public.profiles add column if not exists signup_name text;

update public.profiles p
   set signup_name = left(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'), 120)
  from auth.users u
 where u.id = p.id and p.signup_name is null;

create or replace function public.profiles_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null then return new; end if;
  insert into public.profiles (id, email, signup_name)
  values (new.id, lower(new.email),
          left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 120))
  on conflict (id) do update set email = excluded.email;  -- signup_name never changes
  return new;
end $$;
revoke execute on function public.profiles_sync() from public, anon, authenticated;

create or replace function public.split_my_name()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select public.split_norm(coalesce(i.identity_data ->> 'full_name', i.identity_data ->> 'name'))
       from auth.identities i
      where i.user_id = auth.uid() and i.provider = 'google'
      order by i.created_at
      limit 1),
    (select public.split_norm(p.signup_name)
       from public.profiles p
       join auth.users u on u.id = p.id
      where p.id = auth.uid() and u.email_confirmed_at is not null)
  )
$$;

-- ---------------------------------------------------------------- 2. reserved slots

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

revoke execute on function public.split_my_name(), public.split_link_me() from public, anon;
grant execute on function public.split_my_name(), public.split_link_me() to authenticated;

-- ---------------------------------------------------------------- 3. display names

alter table public.profiles drop constraint if exists profiles_display_name_chars;
alter table public.profiles add constraint profiles_display_name_chars
  check (display_name is null or display_name !~ '[[:cntrl:]\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]');

-- ---------------------------------------------------------------- 4. expenses only via the function

create or replace function public.split_save_expense(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_trip text := p ->> 'trip_id';
  v_amount bigint := (p ->> 'amount_minor')::bigint;
  v_sum bigint;
  v_count int;
begin
  if auth.uid() is null or not public.split_is_member(v_trip) then
    raise exception 'You are not in this trip' using errcode = '42501';
  end if;
  if jsonb_typeof(p -> 'shares') <> 'array' or jsonb_array_length(p -> 'shares') = 0 then
    raise exception 'Pick who this is split between';
  end if;
  if jsonb_array_length(p -> 'shares') > 30 then
    raise exception 'Too many people in one split';
  end if;
  select coalesce(sum((s ->> 'amount_minor')::bigint), 0), count(*)
    into v_sum, v_count from jsonb_array_elements(p -> 'shares') s;
  if v_sum <> v_amount then
    raise exception 'Shares add up to % but the amount is %', v_sum, v_amount;
  end if;
  if p ->> 'kind' = 'payment' and v_count <> 1 then
    raise exception 'A payment goes to one person';
  end if;

  if v_id is null then
    insert into public.split_expenses
      (trip_id, kind, description, category, currency, amount_minor, fx_rate, split_type, paid_by, spent_on, notes, created_by)
    values
      (v_trip, coalesce(p ->> 'kind', 'expense'), p ->> 'description', coalesce(p ->> 'category', 'general'),
       p ->> 'currency', v_amount, (p ->> 'fx_rate')::numeric, coalesce(p ->> 'split_type', 'equal'),
       p ->> 'paid_by', coalesce((p ->> 'spent_on')::date, current_date), nullif(p ->> 'notes', ''), auth.uid())
    returning id into v_id;
  else
    update public.split_expenses set
      kind = coalesce(p ->> 'kind', 'expense'), description = p ->> 'description',
      category = coalesce(p ->> 'category', 'general'), currency = p ->> 'currency',
      amount_minor = v_amount, fx_rate = (p ->> 'fx_rate')::numeric,
      split_type = coalesce(p ->> 'split_type', 'equal'), paid_by = p ->> 'paid_by',
      spent_on = coalesce((p ->> 'spent_on')::date, current_date), notes = nullif(p ->> 'notes', '')
    where id = v_id and trip_id = v_trip;
    if not found then raise exception 'Expense not found'; end if;
    delete from public.split_shares where expense_id = v_id;
  end if;

  insert into public.split_shares (expense_id, trip_id, member_id, amount_minor, weight)
  select v_id, v_trip, s ->> 'member_id', (s ->> 'amount_minor')::bigint, nullif(s ->> 'weight', '')::numeric
    from jsonb_array_elements(p -> 'shares') s;

  return v_id;
end $$;

revoke insert, update on public.split_expenses from authenticated;
revoke insert, delete on public.split_shares from authenticated;
-- Members can still read and delete expenses (shares go with them).
revoke execute on function public.split_save_expense(jsonb) from public, anon;
grant execute on function public.split_save_expense(jsonb) to authenticated;
