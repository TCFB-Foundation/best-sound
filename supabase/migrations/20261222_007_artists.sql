-- BS-R42, SC-BS-23, BS-D45: правки артистов поверх src/content/artists.json. Нет строки: сайт показывает вариант из сборки.
create function public.artist_text_ok(t jsonb, max int) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(t) = 'object' and not exists (
    select 1 from unnest(array['ru', 'en', 'it']) l
    where jsonb_typeof(t -> l) is distinct from 'string' or char_length(t ->> l) not between 1 and max
  ) and (select count(*) from jsonb_object_keys(case when jsonb_typeof(t) = 'object' then t else '{}' end)) = 3, false);
$$;

-- Фото: файл из репозитория («safina-card.jpg») или из хранилища («safina/<uuid>.webp») и точка лица.
create function public.artist_photos_ok(p jsonb, artist text) returns boolean
language sql immutable set search_path = '' as $$
  select case when p is null then true
    when jsonb_typeof(p) <> 'array' then false
    when jsonb_array_length(p) not between 1 and 6 then false
    else not exists (
      select 1 from jsonb_array_elements(p) x
      where coalesce(x ->> 'src', '') !~ ('^' || artist || '(-[a-z0-9-]+\.jpg|/[0-9a-f-]{36}\.(webp|jpg))$')
         or coalesce(x ->> 'focus', '') !~ '^(\d{1,2}|100)% (\d{1,2}|100)%$'
         or char_length(x::text) > 200
    ) end;
$$;

create table public.artists (
  id text primary key check (id in ('safina', 'turner', 'paciotti')),
  genre jsonb not null check (public.artist_text_ok(genre, 60)),
  description jsonb not null check (public.artist_text_ok(description, 200)),
  bio jsonb not null check (public.artist_text_ok(bio, 8000)),
  photos jsonb,
  updated_at timestamptz not null default now(),
  check (public.artist_photos_ok(photos, id))
);

alter table public.artists enable row level security;
revoke all on public.artists from anon, authenticated;
grant select on public.artists to anon, authenticated;
grant insert, update on public.artists to authenticated;

create policy artists_read on public.artists for select to anon, authenticated using (true);
create policy artists_insert_admin on public.artists for insert to authenticated with check ((select public.is_admin()));
create policy artists_update_admin on public.artists for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Хранилище: читают все по прямому адресу, кладут администраторы, заменить или удалить файл нельзя.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artists', 'artists', true, 3145728, array['image/webp', 'image/jpeg']);

create policy artists_photo_insert_admin on storage.objects for insert to authenticated
with check (bucket_id = 'artists' and name ~ '^(safina|turner|paciotti)/[0-9a-f-]{36}(-s)?\.(webp|jpg)$' and (select public.is_admin()));
