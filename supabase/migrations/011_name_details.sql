-- Names may also contain dots (Yaman, Dec 2026): letters plus spaces, dashes and dots,
-- starting with a letter, up to 40 characters. Applies to sign-up and the details screen.
create or replace function public.valid_person_name(p text)
returns boolean language sql immutable set search_path = '' as $$
  select p is not null and char_length(p) between 1 and 40
     and p ~ '^[[:alpha:]][[:alpha:] .-]*$' and p !~ '  |--|\.\.|[ -]$'
$$;

-- "Confirm your details": everyone without a username (Google sign-ups, older accounts)
-- confirms first and last name and picks a username. Sets the leaderboard name to
-- "First Last". Trip matching still uses the name from sign-up, not this one.
create or replace function public.set_my_details(p_first text, p_last text, p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_first text := btrim(regexp_replace(p_first, '\s+', ' ', 'g'));
        v_last text := btrim(regexp_replace(p_last, '\s+', ' ', 'g'));
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if not public.valid_person_name(v_first) or not public.valid_person_name(v_last) then
    raise exception 'First and last name can use letters, spaces, dashes and dots' using errcode = 'check_violation';
  end if;
  perform public.set_my_username(p_username);
  update public.profiles set display_name = v_first || ' ' || v_last where id = auth.uid();
  return v_first || ' ' || v_last;
end $$;
revoke execute on function public.set_my_details(text, text, text) from public, anon;
grant execute on function public.set_my_details(text, text, text) to authenticated;
