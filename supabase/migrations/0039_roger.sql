-- Roger, the in-app assistant: a monthly count of questions and refusals per pilot, to apply each plan's
-- allowance and pause the assistant after repeated off-topic questions. No question or answer text is stored:
-- conversations stay on the pilot's device. Written and read by the server only (service role).
-- The "roger" platform flag starts off: until it is switched on in Admin, only admins and the pilots listed in
-- ROGER_PILOT_IDS can use the assistant.
-- Reversible: drop function public.roger_count; drop table public.roger_usage; delete from public.platform_flags where key = 'roger';

create table if not exists public.roger_usage (
  pilot_id       uuid        not null references public.pilots (id) on delete cascade,
  month          text        not null check (month ~ '^\d{4}-\d{2}$'),
  questions      integer     not null default 0,
  refusals       integer     not null default 0,
  refusal_day    date,
  refusals_day   integer     not null default 0,
  updated_at     timestamptz not null default now(),
  primary key (pilot_id, month)
);
alter table public.roger_usage enable row level security;
revoke all on public.roger_usage from anon, authenticated;

-- One question counted (and, when refused, one refusal for the day). Returns the row after the update.
create or replace function public.roger_count(p_pilot uuid, p_refused boolean)
returns public.roger_usage
language sql
security definer
set search_path = ''
as $$
  insert into public.roger_usage as u (pilot_id, month, questions, refusals, refusal_day, refusals_day)
  values (p_pilot, to_char(now() at time zone 'utc', 'YYYY-MM'), 1, case when p_refused then 1 else 0 end,
          case when p_refused then (now() at time zone 'utc')::date end, case when p_refused then 1 else 0 end)
  on conflict (pilot_id, month) do update set
    questions = u.questions + 1,
    refusals = u.refusals + case when p_refused then 1 else 0 end,
    refusals_day = case
      when not p_refused then u.refusals_day
      when u.refusal_day = (now() at time zone 'utc')::date then u.refusals_day + 1
      else 1 end,
    refusal_day = case when p_refused then (now() at time zone 'utc')::date else u.refusal_day end,
    updated_at = now()
  returning u.*;
$$;
revoke all on function public.roger_count(uuid, boolean) from public, anon, authenticated;
grant execute on function public.roger_count(uuid, boolean) to service_role;
grant all on public.roger_usage to service_role;

insert into public.platform_flags (key, enabled) values ('roger', false) on conflict (key) do nothing;
