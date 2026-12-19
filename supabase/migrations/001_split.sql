-- Trip expenses (Splitwise-style) for the trips site.
--
-- Safe to run on a project that already has other tables: everything here is
-- prefixed split_ and lives in the public schema.
--
-- Security model (the site's code is public, so the database is the only gate):
--   * Every table has row level security on. Nothing is readable by the anon role.
--   * A signed-in user sees a trip group only after their account is linked to
--     one of that trip's participants (split_members.user_id).
--   * Linking happens only through split_link_me() (email set by the admin, or the
--     same participant already linked in another trip) or split_claim() (with the
--     trip's secret invite code). Clients can never write split_members directly.
--   * Groups are created only by an admin (emails in split_admins, which no client
--     can read or write). Admin emails are inserted from the SQL editor, never
--     committed to the repo.
--   * Expenses and their shares are written in one transaction by
--     split_save_expense(), which checks the shares add up to the amount.
--   * Money is stored as integer minor units (cents, pence, fen...).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tables

create table if not exists public.split_admins (
  email text primary key check (email = lower(email))
);

create table if not exists public.split_groups (
  trip_id       text primary key check (trip_id ~ '^[a-z0-9-]{1,40}$'),
  title         text not null check (char_length(title) between 1 and 80),
  base_currency text not null default 'USD' check (base_currency ~ '^[A-Z]{3}$'),
  created_at    timestamptz not null default now()
);

create table if not exists public.split_invites (
  trip_id text primary key references public.split_groups (trip_id) on delete cascade,
  code    text not null unique default encode(extensions.gen_random_bytes(12), 'hex')
);

create table if not exists public.split_members (
  trip_id   text not null references public.split_groups (trip_id) on delete cascade,
  member_id text not null check (member_id ~ '^[a-z0-9-]{1,40}$'),
  name      text not null check (char_length(name) between 1 and 80),
  initials  text not null check (char_length(initials) between 1 and 3),
  email     text check (email = lower(email)),   -- private: not granted to clients
  user_id   uuid references auth.users (id) on delete set null,
  linked_at timestamptz,
  primary key (trip_id, member_id),
  unique (trip_id, user_id)
);

create table if not exists public.split_expenses (
  id           uuid primary key default gen_random_uuid(),
  trip_id      text not null references public.split_groups (trip_id) on delete cascade,
  kind         text not null default 'expense' check (kind in ('expense', 'payment')),
  description  text not null check (char_length(description) between 1 and 120),
  category     text not null default 'general' check (category ~ '^[a-z]{1,20}$'),
  currency     text not null check (currency ~ '^[A-Z]{3}$'),
  amount_minor bigint not null check (amount_minor > 0 and amount_minor < 100000000000),
  fx_rate      numeric(20, 10) not null check (fx_rate > 0),  -- 1 unit of currency = fx_rate units of base
  split_type   text not null default 'equal' check (split_type in ('equal', 'exact', 'percent', 'shares')),
  paid_by      text not null,
  spent_on     date not null default current_date,
  notes        text check (char_length(notes) <= 500),
  created_by   uuid not null default auth.uid() references auth.users (id),
  created_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id),
  updated_at   timestamptz not null default now(),
  unique (id, trip_id),
  foreign key (trip_id, paid_by) references public.split_members (trip_id, member_id)
);

create table if not exists public.split_shares (
  expense_id   uuid not null,
  trip_id      text not null,
  member_id    text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  weight       numeric(12, 4),  -- the percent or share count as entered, for editing
  primary key (expense_id, member_id),
  foreign key (expense_id, trip_id) references public.split_expenses (id, trip_id) on delete cascade,
  foreign key (trip_id, member_id) references public.split_members (trip_id, member_id)
);

create index if not exists split_expenses_trip_idx on public.split_expenses (trip_id, spent_on desc);
create index if not exists split_shares_trip_idx on public.split_shares (trip_id);
create index if not exists split_members_user_idx on public.split_members (user_id);

-- ---------------------------------------------------------------- helpers

-- The caller's verified email from their Google sign-in, lowercased, or null.
create or replace function public.split_my_email()
returns text language sql stable security invoker set search_path = '' as $$
  select case
    when coalesce((auth.jwt() -> 'user_metadata' ->> 'email_verified')::boolean, false)
      or (auth.jwt() -> 'app_metadata' ->> 'provider') = 'google'
    then lower(auth.jwt() ->> 'email')
  end
$$;

create or replace function public.split_is_member(p_trip text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.split_members m
    where m.trip_id = p_trip and m.user_id = auth.uid()
  )
$$;

create or replace function public.split_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and exists (select 1 from public.split_admins a where a.email = public.split_my_email())
$$;

-- ---------------------------------------------------------------- RLS

alter table public.split_admins   enable row level security;
alter table public.split_groups   enable row level security;
alter table public.split_invites  enable row level security;
alter table public.split_members  enable row level security;
alter table public.split_expenses enable row level security;
alter table public.split_shares   enable row level security;

-- No client access at all to admins and invites (only through functions below).
revoke all on public.split_admins, public.split_invites from anon, authenticated;

-- Nothing for anon anywhere.
revoke all on public.split_groups, public.split_members, public.split_expenses, public.split_shares from anon;

-- Groups: members read. Admins create/update through split_ensure_group().
revoke all on public.split_groups from authenticated;
grant select on public.split_groups to authenticated;
drop policy if exists split_groups_read on public.split_groups;
create policy split_groups_read on public.split_groups
  for select to authenticated using (public.split_is_member(trip_id));

-- Members: members read, but never the email column. No direct writes.
revoke all on public.split_members from authenticated;
grant select (trip_id, member_id, name, initials, user_id, linked_at) on public.split_members to authenticated;
drop policy if exists split_members_read on public.split_members;
create policy split_members_read on public.split_members
  for select to authenticated using (public.split_is_member(trip_id));

-- Expenses: members read and delete. Inserts/updates go through split_save_expense()
-- (security invoker, so these policies still apply inside it).
revoke all on public.split_expenses from authenticated;
grant select, insert, update, delete on public.split_expenses to authenticated;
drop policy if exists split_expenses_read on public.split_expenses;
create policy split_expenses_read on public.split_expenses
  for select to authenticated using (public.split_is_member(trip_id));
drop policy if exists split_expenses_insert on public.split_expenses;
create policy split_expenses_insert on public.split_expenses
  for insert to authenticated
  with check (public.split_is_member(trip_id) and created_by = auth.uid());
drop policy if exists split_expenses_update on public.split_expenses;
create policy split_expenses_update on public.split_expenses
  for update to authenticated
  using (public.split_is_member(trip_id))
  with check (public.split_is_member(trip_id));
drop policy if exists split_expenses_delete on public.split_expenses;
create policy split_expenses_delete on public.split_expenses
  for delete to authenticated using (public.split_is_member(trip_id));

revoke all on public.split_shares from authenticated;
grant select, insert, delete on public.split_shares to authenticated;
drop policy if exists split_shares_read on public.split_shares;
create policy split_shares_read on public.split_shares
  for select to authenticated using (public.split_is_member(trip_id));
drop policy if exists split_shares_insert on public.split_shares;
create policy split_shares_insert on public.split_shares
  for insert to authenticated with check (public.split_is_member(trip_id));
drop policy if exists split_shares_delete on public.split_shares;
create policy split_shares_delete on public.split_shares
  for delete to authenticated using (public.split_is_member(trip_id));

-- Keep created_by / created_at honest on update.
create or replace function public.split_expenses_touch()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.trip_id    := old.trip_id;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists split_expenses_touch on public.split_expenses;
create trigger split_expenses_touch before update on public.split_expenses
  for each row execute function public.split_expenses_touch();

-- ---------------------------------------------------------------- functions

-- Link the caller to participants: by the email an admin set, and to the same
-- participant id in other trips once they are linked in one. Returns trip ids linked.
create or replace function public.split_link_me()
returns setof text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := public.split_my_email();
  r record;
begin
  if v_uid is null then return; end if;

  for r in
    select distinct on (m.trip_id) m.trip_id, m.member_id
      from public.split_members m
     where m.user_id is null
       and not exists (select 1 from public.split_members x where x.trip_id = m.trip_id and x.user_id = v_uid)
       and (
         (v_email is not null and m.email = v_email)
         or m.member_id in (select y.member_id from public.split_members y where y.user_id = v_uid)
       )
     order by m.trip_id, (m.email = v_email) desc nulls last
  loop
    update public.split_members
       set user_id = v_uid, linked_at = now()
     where trip_id = r.trip_id and member_id = r.member_id and user_id is null;
    if found then return next r.trip_id; end if;
  end loop;
end $$;

-- Claim a participant slot with the trip's invite code.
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
  update public.split_members m set user_id = v_uid, linked_at = now()
   where m.trip_id = p_trip and m.member_id = p_member and m.user_id is null;
  if not found then
    raise exception 'That person has already joined' using errcode = '23505';
  end if;
end $$;

-- Which participants of a trip are still open to claim (needs the invite code).
create or replace function public.split_open_slots(p_trip text, p_code text)
returns table (member_id text, name text, initials text, claimed boolean)
language sql stable security definer set search_path = '' as $$
  select m.member_id, m.name, m.initials, m.user_id is not null
    from public.split_members m
   where m.trip_id = p_trip
     and exists (select 1 from public.split_invites i where i.trip_id = p_trip and i.code = p_code)
   order by m.name
$$;

-- The invite code, for members to share.
create or replace function public.split_invite_code(p_trip text)
returns text language sql stable security definer set search_path = '' as $$
  select i.code from public.split_invites i
   where i.trip_id = p_trip and public.split_is_member(p_trip)
$$;

-- Admin: create a trip group (or sync new participants into it) from the site's
-- trip data, and link the admin to their own participant. p_members is
-- [{"id":"yaman","name":"Yaman Malik","initials":"YM"}, ...]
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
    update public.split_members m set user_id = v_uid, linked_at = now()
     where m.trip_id = p_trip and m.member_id = p_self and m.user_id is null;
  end if;
end $$;

-- Admin: set (or clear) the Google email that auto-links a participant.
create or replace function public.split_set_member_email(p_trip text, p_member text, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.split_is_admin() or not public.split_is_member(p_trip) then
    raise exception 'Only the trip owner can do this' using errcode = '42501';
  end if;
  update public.split_members
     set email = nullif(lower(trim(p_email)), '')
   where trip_id = p_trip and member_id = p_member;
end $$;

-- Admin: which participants have an email set (without revealing it to others).
create or replace function public.split_member_emails(p_trip text)
returns table (member_id text, email text)
language sql stable security definer set search_path = '' as $$
  select m.member_id, m.email from public.split_members m
   where m.trip_id = p_trip and public.split_is_admin() and public.split_is_member(p_trip)
$$;

-- Admin: unlink a participant (e.g. someone claimed the wrong name).
create or replace function public.split_unlink(p_trip text, p_member text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.split_is_admin() or not public.split_is_member(p_trip) then
    raise exception 'Only the trip owner can do this' using errcode = '42501';
  end if;
  update public.split_members set user_id = null, linked_at = null
   where trip_id = p_trip and member_id = p_member and user_id is distinct from auth.uid();
end $$;

-- Create or update an expense (or payment) and its shares in one transaction.
-- Runs as the caller, so the RLS policies above apply.
create or replace function public.split_save_expense(p jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_trip text := p ->> 'trip_id';
  v_amount bigint := (p ->> 'amount_minor')::bigint;
  v_sum bigint;
  v_count int;
begin
  if not public.split_is_member(v_trip) then
    raise exception 'You are not in this trip' using errcode = '42501';
  end if;
  if jsonb_typeof(p -> 'shares') <> 'array' or jsonb_array_length(p -> 'shares') = 0 then
    raise exception 'Pick who this is split between';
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
      (trip_id, kind, description, category, currency, amount_minor, fx_rate, split_type, paid_by, spent_on, notes)
    values
      (v_trip, coalesce(p ->> 'kind', 'expense'), p ->> 'description', coalesce(p ->> 'category', 'general'),
       p ->> 'currency', v_amount, (p ->> 'fx_rate')::numeric, coalesce(p ->> 'split_type', 'equal'),
       p ->> 'paid_by', coalesce((p ->> 'spent_on')::date, current_date), nullif(p ->> 'notes', ''))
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

-- Tiny query for the scheduled GitHub Action that keeps the free project awake.
create or replace function public.split_keepalive()
returns timestamptz language sql stable security invoker set search_path = '' as $$
  select now()
$$;

-- ---------------------------------------------------------------- grants on functions

revoke execute on function
  public.split_my_email(), public.split_is_member(text), public.split_is_admin(),
  public.split_link_me(), public.split_claim(text, text, text), public.split_open_slots(text, text),
  public.split_invite_code(text), public.split_ensure_group(text, text, jsonb, text),
  public.split_set_member_email(text, text, text), public.split_member_emails(text),
  public.split_unlink(text, text), public.split_save_expense(jsonb), public.split_keepalive(),
  public.split_expenses_touch()
from public, anon, authenticated;

grant execute on function
  public.split_my_email(), public.split_is_member(text), public.split_is_admin(),
  public.split_link_me(), public.split_claim(text, text, text), public.split_open_slots(text, text),
  public.split_invite_code(text), public.split_ensure_group(text, text, jsonb, text),
  public.split_set_member_email(text, text, text), public.split_member_emails(text),
  public.split_unlink(text, text), public.split_save_expense(jsonb)
to authenticated;

grant execute on function public.split_keepalive() to anon, authenticated;
