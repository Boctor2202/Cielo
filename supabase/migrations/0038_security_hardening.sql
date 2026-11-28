-- Security hardening after an audit of the access rules (no pilot data is changed).
--
-- 1. Last-write-wins guard: the server (service role, postgres) always wins, and a pilot can no longer stamp a row
--    in the future, which froze it against every later write (a plan downgrade, an admin revoke).
-- 2. pilots: the e-mail (used to find a crew member) and test_account are no longer the pilot's to write. The
--    e-mail follows the sign-in address (auth.users).
-- 3. flight_revisions: "server" entries are written by the server only.
-- 4. Grants: the public anon key gets no table rights (RLS already denied it everything); no TRUNCATE, REFERENCES
--    or TRIGGER for signed-in users; future tables and functions are not granted to anon by default.
-- 5. The sign-up trigger function cannot be called over the API.
-- 6. attachments bucket: 10 MB at most, images and PDF only.
--
-- Reversible: restore the previous bodies of cielo_lww_guard / cielo_protect_pilot_subscription (0001, 0028),
-- drop trigger cielo_sync_pilot_email on auth.users, drop trigger flight_revisions_server_only, re-grant as before.

-- 1 ------------------------------------------------------------------------------------------------------------------
create or replace function public.cielo_lww_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- the server's writes always apply
  if not public.cielo_is_end_user() then
    return new;
  end if;
  -- a device clock a little ahead is fine; a stamp far in the future is not
  if new.updated_at > now() + interval '5 minutes' then
    new.updated_at := now();
  end if;
  if new.updated_at < old.updated_at then
    return null; -- skip this row, no error (upsert of a stale row is a no-op)
  end if;
  return new;
end;
$$;

-- 2 ------------------------------------------------------------------------------------------------------------------
create or replace function public.cielo_protect_pilot_subscription() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.cielo_is_end_user() then
    if tg_op = 'INSERT' then
      new.subscription_tier := 'free';
      new.subscription_source := null;
      new.subscription_expires_at := null;
      new.trial_started_at := null;
      new.test_account := false;
      -- the address the pilot signed in with, from their verified token
      new.email := coalesce(nullif(auth.jwt() ->> 'email', ''), new.email);
    else
      new.subscription_tier := old.subscription_tier;
      new.subscription_source := old.subscription_source;
      new.subscription_expires_at := old.subscription_expires_at;
      new.created_at := old.created_at;
      new.trial_started_at := old.trial_started_at;
      new.test_account := old.test_account;
      new.email := old.email;
    end if;
  end if;
  return new;
end;
$$;

-- the e-mail of the pilot row follows a change of sign-in address
create or replace function public.cielo_sync_pilot_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update public.pilots set email = new.email, updated_at = now() where id = new.id;
  end if;
  return new;
end;
$$;
revoke execute on function public.cielo_sync_pilot_email() from public, anon, authenticated;

drop trigger if exists cielo_sync_pilot_email on auth.users;
create trigger cielo_sync_pilot_email
  after update of email on auth.users
  for each row execute function public.cielo_sync_pilot_email();

-- 3 ------------------------------------------------------------------------------------------------------------------
create or replace function public.cielo_revision_server_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.cielo_is_end_user() and new.source = 'server' then
    raise exception 'reserved source' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists flight_revisions_server_only on public.flight_revisions;
create trigger flight_revisions_server_only
  before insert on public.flight_revisions
  for each row execute function public.cielo_revision_server_only();

-- 4 ------------------------------------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon;

-- 5 ------------------------------------------------------------------------------------------------------------------
revoke execute on function public.cielo_handle_new_user() from public, anon, authenticated;

-- 6 ------------------------------------------------------------------------------------------------------------------
update storage.buckets
  set file_size_limit = 10485760, allowed_mime_types = array['image/png', 'image/jpeg', 'image/heic', 'image/webp', 'application/pdf']
  where id = 'attachments';
