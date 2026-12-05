-- A limiter the server shares between all its instances, for the routes that cost money (the AI readers, the cover
-- letter, FlightAware, e-mails): until now each instance counted in its own memory, so the real ceiling was several
-- times the intended one and went back to zero whenever an instance restarted.
--
-- rate_hit('docscan:<pilot>', 3600, 20) counts one more call in the current window and answers true when the
-- ceiling is passed. Only the server calls it (service role); no pilot data is kept, only keys and counts.
-- Reversible: drop function public.rate_hit(text, integer, integer); drop table public.rate_hits;

create table if not exists public.rate_hits (
  key         text        not null,
  bucket      bigint      not null,
  n           integer     not null default 0,
  expires_at  timestamptz not null,
  primary key (key, bucket)
);
create index if not exists rate_hits_expires_idx on public.rate_hits (expires_at);
alter table public.rate_hits enable row level security;
-- no policy: read and written by the server only
revoke all on public.rate_hits from anon, authenticated;

create or replace function public.rate_hit(p_key text, p_window integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  w integer := greatest(p_window, 1);
  b bigint := floor(extract(epoch from now()) / w);
  c integer;
begin
  insert into public.rate_hits as r (key, bucket, n, expires_at)
  values (left(p_key, 200), b, 1, now() + make_interval(secs => 2 * w))
  on conflict (key, bucket) do update set n = r.n + 1
  returning r.n into c;
  -- finished windows are swept now and then
  if random() < 0.02 then
    delete from public.rate_hits where expires_at < now();
  end if;
  return c > p_max;
end;
$$;
revoke all on function public.rate_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_hit(text, integer, integer) to service_role;
grant all on public.rate_hits to service_role;
