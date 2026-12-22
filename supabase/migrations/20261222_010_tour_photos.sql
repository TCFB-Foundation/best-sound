-- BS-R41, BS-D51: своё фото тура. Прежние строки не меняются.
-- Фото: файл из репозитория («tour-safina27.jpg») или из хранилища («tours/<uuid>.webp»); focus это точка лица, null значит «как в сборке».
alter table public.tours
  add column focus text check (focus ~ '^(\d{1,2}|100)% (\d{1,2}|100)%$'),
  drop constraint tours_photo_check,
  add constraint tours_photo_check check (photo ~ '^(tour-[a-z0-9-]+\.(jpg|jpeg|png)|tours/[0-9a-f-]{36}\.(webp|jpg))$');
grant insert (focus), update (focus) on public.tours to authenticated;

alter policy artists_photo_insert_admin on storage.objects
with check (bucket_id = 'artists' and name ~ '^(safina|turner|paciotti|site|tours|a-[0-9a-f-]{36})/[0-9a-f-]{36}(-s)?\.(webp|jpg)$' and (select public.is_admin()));
