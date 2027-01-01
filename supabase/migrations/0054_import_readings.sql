-- What Claude read in a PDF, a few pages at a time, kept 30 days for the same pilot: sending the same document again,
-- or coming back after leaving the screen, no longer pays for the reading twice. Keyed by the content of the pages (a
-- fingerprint); the PDF itself is never kept. Only the server reads and writes it. Also tells what each reading costs.
-- Reversible: select cron.unschedule('cielo-import-readings-purge'); drop table public.import_readings;
create table if not exists public.import_readings (
  pilot_id uuid not null references public.pilots (id) on delete cascade,
  part text not null,
  created_at timestamptz not null default now(),
  -- null while the reading is under way
  result jsonb,
  source text,
  legs integer,
  format text,
  input_tokens integer,
  output_tokens integer,
  thinking_tokens integer,
  primary key (pilot_id, part)
);
create index if not exists import_readings_created on public.import_readings (created_at);
alter table public.import_readings enable row level security;
revoke all on public.import_readings from anon, authenticated;

select cron.schedule('cielo-import-readings-purge', '45 3 * * *',
  $$delete from public.import_readings where created_at < now() - interval '30 days'$$);
