-- The pilot's language, for the e-mails the server sends (getting-started e-mails, licence alerts, sign links).
-- Until now the profile was created in French whatever the language of the sign-up, and only the app's first push
-- could change it (German and Spanish were refused). It now follows the language the pilot signs up and signs in
-- with (auth metadata "locale", written by the website and the app).
-- Applied to production on 2026-12-17.

alter table public.pilots drop constraint if exists pilots_locale_check;
alter table public.pilots add constraint pilots_locale_check check (locale in ('fr', 'en', 'es', 'de'));

create or replace function public.cielo_meta_locale(meta jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when meta ->> 'locale' in ('fr', 'en', 'es', 'de') then meta ->> 'locale' end
$$;

-- the pilot profile at sign-up, with the start of the trial the address already had (if any) and its language
create or replace function public.cielo_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fp text := public.cielo_email_fingerprint(new.email);
  first_at timestamptz;
begin
  if fp is not null then
    select first_trial_at into first_at from public.trial_ledger where email_hash = fp;
    insert into public.trial_ledger (email_hash, first_trial_at) values (fp, now()) on conflict (email_hash) do nothing;
  end if;
  insert into public.pilots (id, email, full_name, locale, created_at, updated_at, trial_started_at)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(public.cielo_meta_locale(new.raw_user_meta_data), 'fr'),
    now(),
    now(),
    coalesce(first_at, now())
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- the language a pilot signs in with afterwards
create or replace function public.cielo_sync_pilot_locale()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  l text := public.cielo_meta_locale(new.raw_user_meta_data);
begin
  if l is not null and l is distinct from public.cielo_meta_locale(old.raw_user_meta_data) then
    update public.pilots set locale = l, updated_at = now() where id = new.id and locale is distinct from l;
  end if;
  return new;
end;
$$;

drop trigger if exists cielo_sync_pilot_locale on auth.users;
create trigger cielo_sync_pilot_locale after update of raw_user_meta_data on auth.users
  for each row execute function public.cielo_sync_pilot_locale();

-- the accounts created before: the language they signed up or last signed in with, when known
update public.pilots p
set locale = public.cielo_meta_locale(u.raw_user_meta_data), updated_at = now()
from auth.users u
where u.id = p.id
  and public.cielo_meta_locale(u.raw_user_meta_data) is not null
  and p.locale is distinct from public.cielo_meta_locale(u.raw_user_meta_data);
