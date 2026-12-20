-- A flight deleted for good from the trash (its deleted_at set to 1970-01-01 by the app): its change history,
-- which holds what the flight contained, may be emptied and deleted with it. Otherwise an entry of the trail
-- still never changes once written.
create or replace function public.cielo_revision_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  purged boolean;
begin
  select f.deleted_at < '2000-01-01'::timestamptz into purged
    from public.flights f where f.id = old.flight_id and f.pilot_id = old.pilot_id;
  if coalesce(purged, false) and new.changes = '[]'::jsonb and new.deleted_at is not null then
    new.flight_id := old.flight_id;
    new.pilot_id := old.pilot_id;
    new.at := old.at;
    new.action := old.action;
    new.source := old.source;
    new.created_at := old.created_at;
    return new;
  end if;
  new.flight_id := old.flight_id;
  new.pilot_id := old.pilot_id;
  new.at := old.at;
  new.action := old.action;
  new.source := old.source;
  new.changes := old.changes;
  new.created_at := old.created_at;
  new.deleted_at := old.deleted_at;
  return new;
end;
$$;
