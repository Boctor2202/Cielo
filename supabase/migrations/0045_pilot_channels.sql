-- Where each pilot signed up (the iPhone app or the website) and when they last used each, for the admin page.
-- Read from the sign-in sessions the server already keeps (auth.sessions): the app identifies itself as
-- "Geardown/<build> CFNetwork…", a browser as "Mozilla/…". A session is deleted on sign-out, so the channel of the
-- sign-up is also kept in pilot_channels, written by the first session of a new account. Admin only.
-- Applied to production on 2026-12-18.

create table if not exists public.pilot_channels (
  pilot_id        uuid primary key references public.pilots (id) on delete cascade,
  signup_channel  text not null check (signup_channel in ('app', 'web')),
  created_at      timestamptz not null default now()
);
alter table public.pilot_channels enable row level security;
revoke all on public.pilot_channels from anon, authenticated;
grant all on public.pilot_channels to service_role;

create or replace function public.cielo_session_channel(ua text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when ua like 'Geardown/%' then 'app' when ua like 'Mozilla/%' then 'web' end
$$;

-- the first session of an account opened in the last day: the sign-up's channel
create or replace function public.cielo_record_signup_channel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ch text := public.cielo_session_channel(new.user_agent);
begin
  if ch is not null then
    insert into public.pilot_channels (pilot_id, signup_channel)
    select u.id, ch from auth.users u join public.pilots p on p.id = u.id
    where u.id = new.user_id and u.created_at > now() - interval '1 day'
    on conflict (pilot_id) do nothing;
  end if;
  return new;
exception when others then
  return new; -- never block a sign-in
end;
$$;

drop trigger if exists cielo_record_signup_channel on auth.sessions;
create trigger cielo_record_signup_channel after insert on auth.sessions
  for each row execute function public.cielo_record_signup_channel();

-- the accounts created before: the channel of their oldest session still kept
insert into public.pilot_channels (pilot_id, signup_channel, created_at)
select distinct on (s.user_id) s.user_id, public.cielo_session_channel(s.user_agent), s.created_at
from auth.sessions s join public.pilots p on p.id = s.user_id
where public.cielo_session_channel(s.user_agent) is not null
order by s.user_id, s.created_at
on conflict (pilot_id) do nothing;

-- per pilot: the sign-up channel and the last use of the app and of the website (sessions still kept)
create or replace view public.admin_pilot_channels as
select
  p.id as pilot_id,
  c.signup_channel,
  max(greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc')) filter (where public.cielo_session_channel(s.user_agent) = 'app') as app_seen_at,
  max(greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc')) filter (where public.cielo_session_channel(s.user_agent) = 'web') as web_seen_at
from public.pilots p
left join public.pilot_channels c on c.pilot_id = p.id
left join auth.sessions s on s.user_id = p.id
group by p.id, c.signup_channel;
revoke all on public.admin_pilot_channels from anon, authenticated;
grant select on public.admin_pilot_channels to service_role;
