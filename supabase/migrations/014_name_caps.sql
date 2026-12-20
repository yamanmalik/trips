-- 014: names always start with a capital letter.
-- The first letter of the first and last word is upper-cased ("mohib mahmood" -> "Mohib Mahmood");
-- the rest is left as typed, so "McKinney" or "van der Berg" in the middle keep their case.

create or replace function public.cap_name(p text)
returns text language plpgsql immutable set search_path = '' as $$
declare w text[]; n int;
begin
  if p is null or btrim(p) = '' then return p; end if;
  w := string_to_array(btrim(regexp_replace(p, '\s+', ' ', 'g')), ' ');
  n := array_length(w, 1);
  w[1] := upper(left(w[1], 1)) || substr(w[1], 2);
  w[n] := upper(left(w[n], 1)) || substr(w[n], 2);
  return array_to_string(w, ' ');
end $$;

-- Every display name, however it is saved (sign-up, onboarding, account page, confirm details).
create or replace function public.profiles_cap_name()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.display_name := public.cap_name(new.display_name);
  return new;
end $$;
drop trigger if exists profiles_cap_name on public.profiles;
create trigger profiles_cap_name before insert or update of display_name on public.profiles
  for each row execute function public.profiles_cap_name();

-- First and last name from an email sign-up. Runs right after check_new_user (triggers fire in name order).
create or replace function public.check_new_user_cap()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_first text := new.raw_user_meta_data ->> 'first_name';
        v_last text := new.raw_user_meta_data ->> 'last_name';
begin
  if v_first is not null and v_last is not null then
    v_first := public.cap_name(v_first);
    v_last := public.cap_name(v_last);
    new.raw_user_meta_data := new.raw_user_meta_data
      || jsonb_build_object('first_name', v_first, 'last_name', v_last, 'full_name', v_first || ' ' || v_last);
  end if;
  return new;
end $$;
drop trigger if exists check_new_user_cap on auth.users;
create trigger check_new_user_cap before insert on auth.users
  for each row execute function public.check_new_user_cap();

revoke execute on function public.check_new_user_cap(), public.profiles_cap_name() from public, anon, authenticated;
