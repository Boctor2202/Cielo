-- Clicks on the website's main buttons (App Store, sign-up, demo), for the admin's funnel: one row per visitor,
-- day and button. The visitor is the same daily hash as in site_visits (0036): no cookie, nothing that leads back
-- to a person. Rows older than 13 months are deleted by the server.
-- Reversible: drop table public.site_clicks;
create table if not exists public.site_clicks (
  day date not null,
  visitor text not null check (char_length(visitor) = 20),
  target text not null check (target in ('appstore', 'signup', 'demo')),
  path text,
  created_at timestamptz not null default now(),
  primary key (day, visitor, target)
);
alter table public.site_clicks enable row level security;
-- no policy: written and read by the server only
revoke all on public.site_clicks from anon, authenticated;
