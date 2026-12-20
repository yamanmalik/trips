-- Accounts: email + password sign-up, profiles, countries visited, travel leaderboard.
--
-- Security notes
-- * Name matching now uses the name Google reports (auth.identities), which a user
--   cannot edit. user_metadata (editable by any signed-in user) is no longer trusted.
-- * Email matching uses auth.users.email only once it is confirmed.
-- * Profile email comes from auth.users by trigger and is unique (case-insensitive).
-- * Leaderboard is a security-definer function that returns display name, home
--   country and count only: no emails, no user ids.

-- ---------------------------------------------------------------- trusted identity helpers

create or replace function public.split_my_email()
returns text language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u
   where u.id = auth.uid() and u.email_confirmed_at is not null
$$;

create or replace function public.split_my_name()
returns text language sql stable security definer set search_path = '' as $$
  select public.split_norm(coalesce(i.identity_data ->> 'full_name', i.identity_data ->> 'name'))
    from auth.identities i
   where i.user_id = auth.uid() and i.provider = 'google'
   order by i.created_at
   limit 1
$$;

-- ---------------------------------------------------------------- countries

create table if not exists public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  name text not null
);
alter table public.countries enable row level security;
revoke all on public.countries from anon, authenticated;
grant select on public.countries to anon, authenticated;
drop policy if exists countries_read on public.countries;
create policy countries_read on public.countries for select to anon, authenticated using (true);

insert into public.countries (code, name) values
('AD','Andorra'),
('AE','United Arab Emirates'),
('AF','Afghanistan'),
('AG','Antigua and Barbuda'),
('AI','Anguilla'),
('AL','Albania'),
('AM','Armenia'),
('AO','Angola'),
('AQ','Antarctica'),
('AR','Argentina'),
('AS','American Samoa'),
('AT','Austria'),
('AU','Australia'),
('AW','Aruba'),
('AX','Åland Islands'),
('AZ','Azerbaijan'),
('BA','Bosnia and Herzegovina'),
('BB','Barbados'),
('BD','Bangladesh'),
('BE','Belgium'),
('BF','Burkina Faso'),
('BG','Bulgaria'),
('BH','Bahrain'),
('BI','Burundi'),
('BJ','Benin'),
('BL','Saint Barthélemy'),
('BM','Bermuda'),
('BN','Brunei Darussalam'),
('BO','Bolivia'),
('BQ','Bonaire, Sint Eustatius and Saba'),
('BR','Brazil'),
('BS','Bahamas'),
('BT','Bhutan'),
('BV','Bouvet Island'),
('BW','Botswana'),
('BY','Belarus'),
('BZ','Belize'),
('CA','Canada'),
('CC','Cocos (Keeling) Islands'),
('CD','Congo, The Democratic Republic of the'),
('CF','Central African Republic'),
('CG','Congo'),
('CH','Switzerland'),
('CI','Côte d''Ivoire'),
('CK','Cook Islands'),
('CL','Chile'),
('CM','Cameroon'),
('CN','China'),
('CO','Colombia'),
('CR','Costa Rica'),
('CU','Cuba'),
('CV','Cabo Verde'),
('CW','Curaçao'),
('CX','Christmas Island'),
('CY','Cyprus'),
('CZ','Czechia'),
('DE','Germany'),
('DJ','Djibouti'),
('DK','Denmark'),
('DM','Dominica'),
('DO','Dominican Republic'),
('DZ','Algeria'),
('EC','Ecuador'),
('EE','Estonia'),
('EG','Egypt'),
('EH','Western Sahara'),
('ER','Eritrea'),
('ES','Spain'),
('ET','Ethiopia'),
('FI','Finland'),
('FJ','Fiji'),
('FK','Falkland Islands (Malvinas)'),
('FM','Micronesia, Federated States of'),
('FO','Faroe Islands'),
('FR','France'),
('GA','Gabon'),
('GB','United Kingdom'),
('GD','Grenada'),
('GE','Georgia'),
('GF','French Guiana'),
('GG','Guernsey'),
('GH','Ghana'),
('GI','Gibraltar'),
('GL','Greenland'),
('GM','Gambia'),
('GN','Guinea'),
('GP','Guadeloupe'),
('GQ','Equatorial Guinea'),
('GR','Greece'),
('GS','South Georgia and the South Sandwich Islands'),
('GT','Guatemala'),
('GU','Guam'),
('GW','Guinea-Bissau'),
('GY','Guyana'),
('HK','Hong Kong'),
('HM','Heard Island and McDonald Islands'),
('HN','Honduras'),
('HR','Croatia'),
('HT','Haiti'),
('HU','Hungary'),
('ID','Indonesia'),
('IE','Ireland'),
('IL','Israel'),
('IM','Isle of Man'),
('IN','India'),
('IO','British Indian Ocean Territory'),
('IQ','Iraq'),
('IR','Iran'),
('IS','Iceland'),
('IT','Italy'),
('JE','Jersey'),
('JM','Jamaica'),
('JO','Jordan'),
('JP','Japan'),
('KE','Kenya'),
('KG','Kyrgyzstan'),
('KH','Cambodia'),
('KI','Kiribati'),
('KM','Comoros'),
('KN','Saint Kitts and Nevis'),
('KP','North Korea'),
('KR','South Korea'),
('KW','Kuwait'),
('KY','Cayman Islands'),
('KZ','Kazakhstan'),
('LA','Laos'),
('LB','Lebanon'),
('LC','Saint Lucia'),
('LI','Liechtenstein'),
('LK','Sri Lanka'),
('LR','Liberia'),
('LS','Lesotho'),
('LT','Lithuania'),
('LU','Luxembourg'),
('LV','Latvia'),
('LY','Libya'),
('MA','Morocco'),
('MC','Monaco'),
('MD','Moldova'),
('ME','Montenegro'),
('MF','Saint Martin (French part)'),
('MG','Madagascar'),
('MH','Marshall Islands'),
('MK','North Macedonia'),
('ML','Mali'),
('MM','Myanmar'),
('MN','Mongolia'),
('MO','Macao'),
('MP','Northern Mariana Islands'),
('MQ','Martinique'),
('MR','Mauritania'),
('MS','Montserrat'),
('MT','Malta'),
('MU','Mauritius'),
('MV','Maldives'),
('MW','Malawi'),
('MX','Mexico'),
('MY','Malaysia'),
('MZ','Mozambique'),
('NA','Namibia'),
('NC','New Caledonia'),
('NE','Niger'),
('NF','Norfolk Island'),
('NG','Nigeria'),
('NI','Nicaragua'),
('NL','Netherlands'),
('NO','Norway'),
('NP','Nepal'),
('NR','Nauru'),
('NU','Niue'),
('NZ','New Zealand'),
('OM','Oman'),
('PA','Panama'),
('PE','Peru'),
('PF','French Polynesia'),
('PG','Papua New Guinea'),
('PH','Philippines'),
('PK','Pakistan'),
('PL','Poland'),
('PM','Saint Pierre and Miquelon'),
('PN','Pitcairn'),
('PR','Puerto Rico'),
('PS','Palestine, State of'),
('PT','Portugal'),
('PW','Palau'),
('PY','Paraguay'),
('QA','Qatar'),
('RE','Réunion'),
('RO','Romania'),
('RS','Serbia'),
('RU','Russian Federation'),
('RW','Rwanda'),
('SA','Saudi Arabia'),
('SB','Solomon Islands'),
('SC','Seychelles'),
('SD','Sudan'),
('SE','Sweden'),
('SG','Singapore'),
('SH','Saint Helena, Ascension and Tristan da Cunha'),
('SI','Slovenia'),
('SJ','Svalbard and Jan Mayen'),
('SK','Slovakia'),
('SL','Sierra Leone'),
('SM','San Marino'),
('SN','Senegal'),
('SO','Somalia'),
('SR','Suriname'),
('SS','South Sudan'),
('ST','Sao Tome and Principe'),
('SV','El Salvador'),
('SX','Sint Maarten (Dutch part)'),
('SY','Syria'),
('SZ','Eswatini'),
('TC','Turks and Caicos Islands'),
('TD','Chad'),
('TF','French Southern Territories'),
('TG','Togo'),
('TH','Thailand'),
('TJ','Tajikistan'),
('TK','Tokelau'),
('TL','Timor-Leste'),
('TM','Turkmenistan'),
('TN','Tunisia'),
('TO','Tonga'),
('TR','Türkiye'),
('TT','Trinidad and Tobago'),
('TV','Tuvalu'),
('TW','Taiwan'),
('TZ','Tanzania'),
('UA','Ukraine'),
('UG','Uganda'),
('UM','United States Minor Outlying Islands'),
('US','United States'),
('UY','Uruguay'),
('UZ','Uzbekistan'),
('VA','Holy See (Vatican City State)'),
('VC','Saint Vincent and the Grenadines'),
('VE','Venezuela'),
('VG','Virgin Islands, British'),
('VI','Virgin Islands, U.S.'),
('VN','Vietnam'),
('VU','Vanuatu'),
('WF','Wallis and Futuna'),
('WS','Samoa'),
('YE','Yemen'),
('YT','Mayotte'),
('ZA','South Africa'),
('ZM','Zambia'),
('ZW','Zimbabwe')
on conflict (code) do update set name = excluded.name;

-- ---------------------------------------------------------------- profiles

create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  email               text not null,
  display_name        text check (display_name is null or char_length(btrim(display_name)) between 2 and 32),
  home_country        text references public.countries (code),
  show_on_leaderboard boolean not null default true,
  hidden              boolean not null default false,  -- owner can hide fake entries
  onboarded_at        timestamptz,
  created_at          timestamptz not null default now()
);
create unique index if not exists profiles_email_unique on public.profiles (lower(email));

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, home_country, show_on_leaderboard) on public.profiles to authenticated;

drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- One profile per account, created and kept in step with auth.users.
create or replace function public.profiles_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null then return new; end if;
  insert into public.profiles (id, email) values (new.id, lower(new.email))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
revoke execute on function public.profiles_sync() from public, anon, authenticated;

drop trigger if exists profiles_sync on auth.users;
create trigger profiles_sync after insert or update of email on auth.users
  for each row execute function public.profiles_sync();

insert into public.profiles (id, email)
select u.id, lower(u.email) from auth.users u where u.email is not null
on conflict (id) do nothing;

-- ---------------------------------------------------------------- countries visited

create table if not exists public.visited (
  user_id    uuid not null references auth.users (id) on delete cascade,
  country    text not null references public.countries (code),
  created_at timestamptz not null default now(),
  primary key (user_id, country)
);
alter table public.visited enable row level security;
revoke all on public.visited from anon, authenticated;
grant select, insert, delete on public.visited to authenticated;

drop policy if exists visited_read_own on public.visited;
create policy visited_read_own on public.visited for select to authenticated using (user_id = auth.uid());
drop policy if exists visited_insert_own on public.visited;
create policy visited_insert_own on public.visited for insert to authenticated with check (user_id = auth.uid());
drop policy if exists visited_delete_own on public.visited;
create policy visited_delete_own on public.visited for delete to authenticated using (user_id = auth.uid());

-- Finish onboarding in one call: profile fields + the full set of countries.
create or replace function public.save_onboarding(p_name text, p_home text, p_countries text[], p_public boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if coalesce(array_length(p_countries, 1), 0) > 260 then raise exception 'Too many countries'; end if;
  update public.profiles
     set display_name = btrim(p_name), home_country = upper(p_home), show_on_leaderboard = coalesce(p_public, true)
   where id = v_uid;
  delete from public.visited where user_id = v_uid and not (country = any (p_countries));
  insert into public.visited (user_id, country)
  select v_uid, c from (select distinct upper(x) as c from unnest(p_countries) x) s
  on conflict do nothing;
  update public.profiles set onboarded_at = coalesce(onboarded_at, now()) where id = v_uid;
end $$;
-- save_onboarding runs as the caller, so the caller needs this column too (it only affects their own row).
grant update (onboarded_at) on public.profiles to authenticated;

-- ---------------------------------------------------------------- leaderboard (public)

create or replace function public.travel_leaderboard(p_limit int default 50)
returns table (rank bigint, display_name text, home_country text, countries bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select rank() over (order by count(v.country) desc), p.display_name, p.home_country,
         count(v.country), p.id = auth.uid()
    from public.profiles p
    join public.visited v on v.user_id = p.id
   where p.onboarded_at is not null and p.show_on_leaderboard and not p.hidden and p.display_name is not null
   group by p.id
   order by 4 desc, p.display_name
   limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

-- Owner only: hide or unhide a fake entry by display name.
create or replace function public.admin_hide_traveler(p_display_name text, p_hidden boolean)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.split_is_admin() then raise exception 'Only the owner can do this' using errcode = '42501'; end if;
  update public.profiles set hidden = p_hidden where display_name = p_display_name;
  get diagnostics n = row_count;
  return n;
end $$;

-- Delete my account and everything tied to it (profile, countries, trip links).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  update public.split_members set user_id = null, linked_at = null, linked_via = null where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
exception when foreign_key_violation then
  raise exception 'You have shared expenses on a trip. Ask the trip owner to remove them first.';
end $$;

revoke execute on function public.split_my_email(), public.split_my_name(), public.save_onboarding(text, text, text[], boolean),
  public.travel_leaderboard(int), public.admin_hide_traveler(text, boolean), public.delete_my_account()
  from public, anon, authenticated;
grant execute on function public.split_my_email(), public.split_my_name(), public.save_onboarding(text, text, text[], boolean),
  public.admin_hide_traveler(text, boolean), public.delete_my_account() to authenticated;
grant execute on function public.travel_leaderboard(int) to anon, authenticated;
