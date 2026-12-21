-- Allow Italian, Russian and Arabic as preferred_language (constraint widened, no data touched).
alter table public.profiles drop constraint if exists profiles_preferred_language_check;
alter table public.profiles
  add constraint profiles_preferred_language_check
  check (preferred_language in ('tr', 'en', 'de', 'fr', 'es', 'it', 'ru', 'ar'));
