-- Leaderboard cards show each traveler's flags, so the public leaderboard also
-- returns the list of country codes (still no emails or user ids). Only people
-- who finished onboarding and chose to be on the leaderboard are listed.

drop function if exists public.travel_leaderboard(int);
create function public.travel_leaderboard(p_limit int default 50)
returns table (rank bigint, display_name text, home_country text, countries bigint, codes text[], is_me boolean)
language sql stable security definer set search_path = '' as $$
  select rank() over (order by count(v.country) desc), p.display_name, p.home_country,
         count(v.country), array_agg(v.country order by v.created_at, v.country), p.id = auth.uid()
    from public.profiles p
    join public.visited v on v.user_id = p.id
   where p.onboarded_at is not null and p.show_on_leaderboard and not p.hidden and p.display_name is not null
   group by p.id
   order by 4 desc, p.display_name
   limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;
revoke execute on function public.travel_leaderboard(int) from public;
grant execute on function public.travel_leaderboard(int) to anon, authenticated;
