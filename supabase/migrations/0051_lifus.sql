-- Line flying under supervision (LIFUS, line training after a type rating or an upgrade): minutes of the flight,
-- kept apart from its function time. Entered by hand or read from a logbook file that has the column.

alter table public.flights
  add column if not exists lifus_min integer check (lifus_min is null or lifus_min between 0 and 2880);
