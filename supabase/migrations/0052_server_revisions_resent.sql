-- History entries written by the server (source "server": a signature by link, a correction) are pulled by the apps
-- and older versions send them back at the next sync: the reserved source then refused them on every run. An entry
-- the pilot already has is let through (flight_revisions_immutable keeps its content as it was); a new one is still
-- refused.
-- Rollback: re-create the function as in 0038.
create or replace function public.cielo_revision_server_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.cielo_is_end_user() and new.source = 'server'
     and not exists (select 1 from public.flight_revisions r where r.id = new.id and r.pilot_id = new.pilot_id and r.source = 'server') then
    raise exception 'reserved source' using errcode = '42501';
  end if;
  return new;
end;
$$;
