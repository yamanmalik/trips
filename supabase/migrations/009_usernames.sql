-- Usernames (Yaman, Dec 2026): every account has one, unique across the site
-- (case-insensitive), 3-30 characters of letters, numbers, "." and "_".
-- Email sign-ups choose it on the form; Google sign-ups and older accounts are
-- asked on their next visit and can't continue until they pick one.
-- Usernames are meant to become how people are linked to trips later; the
-- current first-name links are left as they are for now.

alter table public.profiles add column if not exists username text;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[A-Za-z0-9._]{3,30}$');
create unique index if not exists profiles_username_unique on public.profiles (lower(username));

-- Taken = used by a profile, or asked for by an email sign-up that is still waiting to be created.
create or replace function public.username_available(p_username text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_username, '') ~ '^[A-Za-z0-9._]{3,30}$'
     and not exists (select 1 from public.profiles p where lower(p.username) = lower(p_username))
     and not exists (select 1 from auth.users u
                      where lower(u.raw_user_meta_data ->> 'username') = lower(p_username)
                        and not exists (select 1 from public.profiles p where p.id = u.id and p.username is not null))
$$;
revoke execute on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

create or replace function public.set_my_username(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare v text := trim(p_username);
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if v !~ '^[A-Za-z0-9._]{3,30}$' then
    raise exception 'Usernames are 3 to 30 letters, numbers, dots or underscores' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.profiles where lower(username) = lower(v) and id <> auth.uid())
     or exists (select 1 from auth.users where id <> auth.uid() and lower(raw_user_meta_data ->> 'username') = lower(v)) then
    raise exception 'That username is taken' using errcode = 'unique_violation';
  end if;
  update public.profiles set username = v where id = auth.uid();
  return v;
end $$;
revoke execute on function public.set_my_username(text) from public, anon;
grant execute on function public.set_my_username(text) to authenticated;

-- Email sign-ups must send a valid, free username (checked before the account is created).
create or replace function public.check_new_username()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := trim(new.raw_user_meta_data ->> 'username');
begin
  if coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email' then
    if not public.username_available(v) then
      raise exception 'Username missing, invalid or taken' using errcode = 'check_violation';
    end if;
    new.raw_user_meta_data := new.raw_user_meta_data || jsonb_build_object('username', v);
  end if;
  return new;
end $$;
revoke execute on function public.check_new_username() from public, anon, authenticated;
drop trigger if exists check_new_username on auth.users;
create trigger check_new_username before insert on auth.users
  for each row execute function public.check_new_username();

-- Copy it onto the profile once the account exists (runs after profiles_sync).
create or replace function public.profile_username_from_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ? 'username' then
    update public.profiles set username = new.raw_user_meta_data ->> 'username'
     where id = new.id and username is null;
  end if;
  return new;
end $$;
revoke execute on function public.profile_username_from_signup() from public, anon, authenticated;
drop trigger if exists zz_profile_username on auth.users;
create trigger zz_profile_username after insert on auth.users
  for each row execute function public.profile_username_from_signup();
