-- BS-R65, BS-D48: новые артисты, имена, скрытие. Прежние строки не меняются.
create function public.artist_id_ok(id text) returns boolean
language sql immutable set search_path = '' as $$
  select id ~ '^(safina|turner|paciotti|a-[0-9a-f-]{36})$';
$$;

alter table public.artists
  add column name text check (char_length(btrim(name)) between 1 and 60),
  add column hidden boolean not null default false,
  add column created_at timestamptz not null default now(),
  drop constraint artists_id_check,
  add constraint artists_id_check check (public.artist_id_ok(id)),
  drop constraint artists_bio_check,
  add constraint artists_bio_check check (public.artist_text_ok(bio, 8000) or bio = '{"ru":"","en":"","it":""}'),
  -- у артиста, которого нет в сборке, имя и фото взять больше неоткуда
  add constraint artists_new_check check (id !~ '^a-' or (name is not null and photos is not null));

alter table public.tours drop constraint tours_artist_check, add constraint tours_artist_check check (public.artist_id_ok(artist));
alter table public.requests drop constraint requests_artist_check, add constraint requests_artist_check check (artist is null or public.artist_id_ok(artist));

alter policy artists_photo_insert_admin on storage.objects
with check (bucket_id = 'artists' and name ~ '^(safina|turner|paciotti|site|a-[0-9a-f-]{36})/[0-9a-f-]{36}(-s)?\.(webp|jpg)$' and (select public.is_admin()));
