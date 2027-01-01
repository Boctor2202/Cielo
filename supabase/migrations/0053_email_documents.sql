-- Document alerts by e-mail (licence, medical) can be turned off too, apart from the tips: from the settings, or with
-- the "unsubscribe" link at the foot of the alert. No row, or true: sent. The phone's notifications do not depend on it.
-- email_preferences.tips now also covers the reminders before the end of the trial.
-- Reversible: alter table public.email_preferences drop column documents;
alter table public.email_preferences add column if not exists documents boolean not null default true;
