-- Takeoffs in the carried totals of a previous logbook (until now only the landings were kept, so a paper logbook's
-- takeoffs were missing from the totals). Existing rows get 0; older apps that do not send the columns keep working.
-- Reversible: alter table public.opening_balances drop column takeoffs_day, drop column takeoffs_night;

alter table public.opening_balances
  add column if not exists takeoffs_day   integer not null default 0 check (takeoffs_day >= 0),
  add column if not exists takeoffs_night integer not null default 0 check (takeoffs_night >= 0);
