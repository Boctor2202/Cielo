-- The steps of a logbook import (screen opened, document chosen, read, imported, error), so a pilot whose import
-- did not work can be helped. Never the document, its name or its flights: the step, the kind of file, an error code.
-- Written by the server only (/api/import-step); each pilot may read their own rows (GDPR export). Kept 90 days.
-- Applied to production on 2026-12-27.
-- Reversible: select cron.unschedule('cielo-import-steps-purge'); drop table public.import_steps;

create table if not exists public.import_steps (
  id         uuid primary key default gen_random_uuid(),
  pilot_id   uuid not null references public.pilots (id) on delete cascade,
  step       text not null check (step in ('open', 'file', 'read', 'done', 'error')),
  file_type  text check (file_type in ('pdf', 'csv', 'xlsx', 'xls', 'photo', 'text', 'other')),
  error      text check (char_length(error) <= 24),
  platform   text not null check (platform in ('ios', 'android', 'web')),
  created_at timestamptz not null default now()
);
create index if not exists import_steps_pilot_idx on public.import_steps (pilot_id, created_at desc);
create index if not exists import_steps_created_idx on public.import_steps (created_at);
alter table public.import_steps enable row level security;
revoke all on public.import_steps from anon, authenticated;
grant select on public.import_steps to authenticated;
grant all on public.import_steps to service_role;
drop policy if exists "own import steps" on public.import_steps;
create policy "own import steps" on public.import_steps
  for select to authenticated using (pilot_id = (select auth.uid()));

select cron.schedule('cielo-import-steps-purge', '40 3 * * *',
  $$delete from public.import_steps where created_at < now() - interval '90 days'$$);
