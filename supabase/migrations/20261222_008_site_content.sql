-- BS-R63, BS-D47: правки блоков сайта поверх текстов из кода. Нет строки или value = null: сайт показывает вариант из сборки.
create table public.site_content (
  key text primary key check (key ~ '^[a-zA-Z][a-zA-Z0-9.-]{0,40}$'),
  value jsonb check (char_length(value::text) <= 12000),
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;
revoke all on public.site_content from anon, authenticated;
grant select on public.site_content to anon, authenticated;
grant insert, update on public.site_content to authenticated;

create policy site_content_read on public.site_content for select to anon, authenticated using (true);
create policy site_content_insert_admin on public.site_content for insert to authenticated with check ((select public.is_admin()));
create policy site_content_update_admin on public.site_content for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Фото блоков лежат в том же хранилище, в папке site.
alter policy artists_photo_insert_admin on storage.objects
with check (bucket_id = 'artists' and name ~ '^(safina|turner|paciotti|site)/[0-9a-f-]{36}(-s)?\.(webp|jpg)$' and (select public.is_admin()));
