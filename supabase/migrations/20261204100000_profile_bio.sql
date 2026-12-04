-- Short "about me" text on profiles (adds a nullable column, no data touched).
alter table public.profiles
  add column if not exists bio text check (bio is null or char_length(bio) <= 160);

-- users may edit their own bio (column-level grant, like the other editable profile fields)
grant update (bio) on public.profiles to authenticated;
