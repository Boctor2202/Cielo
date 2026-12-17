-- E-mails that help a new pilot get going (welcome, import and roster nudges), sent by the lifecycle-emails function.
--  - email_preferences: whether the pilot wants these e-mails (no row: yes). The pilot reads and changes their own
--    row from the app; the unsubscribe link in each e-mail turns it off without signing in.
--  - lifecycle_email_log: one row per pilot and e-mail, so a re-run of the job never sends twice.
-- Account e-mails (trial end, licence alerts, signature links) do not depend on email_preferences.
-- Reversible: drop table public.lifecycle_email_log; drop table public.email_preferences;
-- Applied to production on 2026-12-17.

create table if not exists public.email_preferences (
  pilot_id   uuid primary key references public.pilots (id) on delete cascade,
  tips       boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.email_preferences enable row level security;
drop policy if exists "own email preferences" on public.email_preferences;
create policy "own email preferences" on public.email_preferences
  for all to authenticated using (pilot_id = (select auth.uid())) with check (pilot_id = (select auth.uid()));

create table if not exists public.lifecycle_email_log (
  pilot_id uuid not null references public.pilots (id) on delete cascade,
  kind     text not null check (kind in ('welcome', 'import_d2', 'roster_d5', 'import_d10', 'import_d18')),
  sent_at  timestamptz not null default now(),
  primary key (pilot_id, kind)
);
alter table public.lifecycle_email_log enable row level security;
-- no policy: written and read by the server only
