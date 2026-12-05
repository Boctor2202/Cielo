-- The app's look on the pilot's account, so it follows them from the iPhone to the website: theme, accent colour and
-- a background for each mode ({ theme, accent, dark, light }, the app keeps only values it knows). Null: defaults.
-- Reversible: alter table public.pilots drop column appearance;

alter table public.pilots
  add column if not exists appearance jsonb check (appearance is null or (jsonb_typeof(appearance) = 'object' and pg_column_size(appearance) < 2000));
