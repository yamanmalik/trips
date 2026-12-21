-- 015: flights people have taken, for the Flights view of the travel map.
-- Only the airports are needed; the flight number and date are optional.
-- Airport codes are checked against the site's own airport list in the browser,
-- and here only for shape. Each person sees and changes only their own flights.

create table if not exists public.flights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  origin text not null check (origin ~ '^[A-Z]{3}$'),
  dest text not null check (dest ~ '^[A-Z]{3}$'),
  flight_no text check (flight_no ~ '^([A-Z0-9]{2}|[A-Z]{3})[0-9]{1,4}[A-Z]?$'),
  flown_on date check (flown_on between date '1950-01-01' and date '2100-01-01'),
  created_at timestamptz not null default now(),
  check (origin <> dest)
);
create index if not exists flights_user on public.flights (user_id, flown_on desc);

alter table public.flights enable row level security;
revoke all on public.flights from anon, authenticated;
grant select, insert, update, delete on public.flights to authenticated;

drop policy if exists flights_read_own on public.flights;
create policy flights_read_own on public.flights for select to authenticated using (user_id = auth.uid());
drop policy if exists flights_insert_own on public.flights;
create policy flights_insert_own on public.flights for insert to authenticated with check (user_id = auth.uid());
drop policy if exists flights_update_own on public.flights;
create policy flights_update_own on public.flights for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists flights_delete_own on public.flights;
create policy flights_delete_own on public.flights for delete to authenticated using (user_id = auth.uid());

-- A generous cap so one account can't fill the free database.
create or replace function public.flights_cap()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.flights where user_id = new.user_id) >= 2000 then
    raise exception 'You can save up to 2,000 flights.';
  end if;
  return new;
end $$;
revoke execute on function public.flights_cap() from public, anon, authenticated;
drop trigger if exists flights_cap on public.flights;
create trigger flights_cap before insert on public.flights for each row execute function public.flights_cap();
