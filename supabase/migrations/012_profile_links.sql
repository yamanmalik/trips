-- 012: tap a person to open their profile.
-- The leaderboard now returns each traveler's username, and trip pages can look up
-- the usernames of a trip's linked participants (never emails or user ids).

drop function if exists public.travel_leaderboard(int);
create function public.travel_leaderboard(p_limit int default 50)
returns table (rank bigint, display_name text, home_country text, countries bigint, codes text[], is_me boolean, username text)
language sql stable security definer set search_path = '' as $$
  select rank() over (order by count(v.country) desc), p.display_name, p.home_country,
         count(v.country), array_agg(v.country order by v.created_at, v.country), p.id = auth.uid(), p.username
    from public.profiles p
    join public.visited v on v.user_id = p.id
   where p.onboarded_at is not null and p.show_on_leaderboard and not p.hidden and p.display_name is not null
   group by p.id
   order by 4 desc, p.display_name
   limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;
revoke execute on function public.travel_leaderboard(int) from public;
grant execute on function public.travel_leaderboard(int) to anon, authenticated;

-- Participant slot -> username, for anyone signed in (trip names are already public on the site).
create or replace function public.trip_member_usernames(p_trip text)
returns table (member_id text, username text)
language sql stable security definer set search_path = '' as $$
  select m.member_id, p.username
    from public.split_members m
    join public.profiles p on p.id = m.user_id
   where auth.uid() is not null and m.trip_id = p_trip and p.username is not null and not p.hidden
$$;
revoke execute on function public.trip_member_usernames(text) from public, anon;
grant execute on function public.trip_member_usernames(text) to authenticated;
