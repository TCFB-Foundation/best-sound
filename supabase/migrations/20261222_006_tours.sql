-- BS-R41, SC-BS-22: афиша в базе. Читают все (только опубликованное), меняют администраторы, строки не удаляются.
create function public.tour_dates_ok(dates jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(dates) <> 'array' then false
    when jsonb_array_length(dates) not between 1 and 100 then false
    else not exists (
      select 1 from jsonb_array_elements(dates) d
      where coalesce(d ->> 'date', '') !~ '^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$'
         or char_length(coalesce(d ->> 'city', '')) not between 1 and 80
         or char_length(d::text) > 500
    ) end;
$$;

create table public.tours (
  id text primary key default 't-' || gen_random_uuid() check (id ~ '^[a-z0-9-]{1,48}$'),
  artist text not null check (artist in ('safina', 'turner', 'paciotti')),
  year int not null check (year between 2000 and 2100),
  title jsonb not null check (char_length(coalesce(title ->> 'ru', '')) between 1 and 120 and char_length(title::text) <= 500),
  photo text check (photo ~ '^tour-[a-z0-9-]+\.(jpg|jpeg|png)$'),
  dates jsonb not null check (public.tour_dates_ok(dates)),
  hidden boolean not null default false,
  deleted_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.tours enable row level security;
revoke all on public.tours from anon, authenticated;
grant select on public.tours to anon, authenticated;
grant insert (artist, year, title, photo, dates, hidden) on public.tours to authenticated;
grant update (artist, year, title, photo, dates, hidden, deleted_at, updated_at) on public.tours to authenticated;

create policy tours_read_public on public.tours for select to anon, authenticated using (not hidden and deleted_at is null);
create policy tours_read_admin on public.tours for select to authenticated using ((select public.is_admin()));
create policy tours_insert_admin on public.tours for insert to authenticated with check ((select public.is_admin()));
create policy tours_update_admin on public.tours for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Афиша, которая уже на сайте (src/content/tours.json на 22.12.2026).
insert into public.tours (id, artist, year, title, photo, dates) values
  ('safina27', 'safina', 2027, '{"ru":"Тур с большим оркестром","en":"Tour with grand orchestra","it":"Tour con grande orchestra"}', 'tour-safina27.jpg', '[{"date":"2027-02-28","city":"Kaliningrad"},{"date":"2027-03-03","city":"Saint Petersburg"},{"date":"2027-03-05","city":"Moscow"},{"date":"2027-03-08","city":"Essentuki"},{"date":"2027-03-10","city":"Rostov-on-Don"},{"date":"2027-03-12","city":"Volgograd"},{"date":"2027-03-14","city":"Sochi"},{"date":"2027-03-16","city":"Krasnodar"},{"date":"2027-03-18","city":"Stavropol"}]'),
  ('safina26autumn', 'safina', 2026, '{"ru":"Осенний тур","en":"Autumn tour","it":"Tour d''autunno"}', 'tour-safina26autumn.jpg', '[{"date":"2026-11-29","city":"Izhevsk"},{"date":"2026-12-02","city":"Yaroslavl"},{"date":"2026-12-04","city":"Kazan"},{"date":"2026-12-06","city":"Nizhny Novgorod"},{"date":"2026-12-10","city":"Kaluga"},{"date":"2026-12-12","city":"Penza"},{"date":"2026-12-14","city":"Voronezh"}]'),
  ('safina26', 'safina', 2026, '{"ru":"Европа и Азия","en":"Europe & Asia","it":"Europa e Asia"}', 'tour-safina26.jpg', '[{"date":"2026-02-21","city":"Tashkent"},{"date":"2026-02-24","city":"Bishkek"},{"date":"2026-02-26","city":"Minsk"},{"date":"2026-02-28","city":"Kaliningrad"},{"date":"2026-03-02","city":"Saint Petersburg"},{"date":"2026-03-04","city":"Moscow"},{"date":"2026-03-08","city":"Chelyabinsk"},{"date":"2026-03-10","city":"Ufa"},{"date":"2026-03-12","city":"Ekaterinburg"},{"date":"2026-03-14","city":"Samara"},{"date":"2026-03-16","city":"Novosibirsk"},{"date":"2026-03-18","city":"Omsk"}]'),
  ('safina25', 'safina', 2025, '{"ru":"Осенний тур","en":"Autumn tour","it":"Tour d''autunno"}', 'tour-safina25.jpg', '[{"date":"2025-09-23","city":"Krasnodar"},{"date":"2025-09-25","city":"Essentuki"},{"date":"2025-09-29","city":"Sochi"},{"date":"2025-10-02","city":"Volgograd"},{"date":"2025-11-24","city":"Kostroma"},{"date":"2025-11-26","city":"Pskov"},{"date":"2025-11-28","city":"Velikiy Novgorod"},{"date":"2025-11-30","city":"Cherepovets"},{"date":"2025-12-02","city":"Ivanovo"},{"date":"2025-12-04","city":"Vladimir"}]'),
  ('safina25spring', 'safina', 2025, '{"ru":"Весенний тур","en":"Spring tour","it":"Tour di primavera"}', 'tour-safina25spring.jpg', '[{"date":"2025-02-27","city":"Minsk"},{"date":"2025-03-01","city":"Kaliningrad"},{"date":"2025-03-03","city":"Moscow"},{"date":"2025-03-05","city":"Saint Petersburg"},{"date":"2025-03-07","city":"Samara"},{"date":"2025-03-09","city":"Ufa"},{"date":"2025-03-11","city":"Ekaterinburg"},{"date":"2025-03-13","city":"Tyumen"},{"date":"2025-03-15","city":"Novosibirsk"},{"date":"2025-03-17","city":"Krasnoyarsk"},{"date":"2025-03-20","city":"Nizhny Novgorod"},{"date":"2025-03-23","city":"Kazan"}]'),
  ('turner24', 'turner', 2024, '{"ru":"Рок-тур","en":"Rock tour","it":"Tour rock"}', 'tour-turner24.jpg', '[{"date":"2024-10-24","city":"Moscow"},{"date":"2024-10-26","city":"Ekaterinburg"}]'),
  ('paciotti24', 'paciotti', 2024, '{"ru":"Кроссовер","en":"Crossover","it":"Crossover"}', 'tour-paciotti24.jpg', '[{"date":"2024-10-26","city":"Kaliningrad"}]'),
  ('safina24', 'safina', 2024, '{"ru":"Тур","en":"Tour","it":"Tour"}', 'tour-safina24.jpg', '[{"date":"2024-03-03","city":"Kaliningrad"},{"date":"2024-03-05","city":"Saint Petersburg"},{"date":"2024-03-07","city":"Moscow"},{"date":"2024-03-09","city":"Ufa"},{"date":"2024-03-11","city":"Chelyabinsk"},{"date":"2024-03-13","city":"Ekaterinburg"},{"date":"2024-03-17","city":"Tyumen"},{"date":"2024-03-19","city":"Novosibirsk"},{"date":"2024-03-21","city":"Volgograd"},{"date":"2024-07-09","city":"Krasnodar"},{"date":"2024-07-11","city":"Sochi"},{"date":"2024-07-15","city":"Essentuki"},{"date":"2024-07-18","city":"Gelendzhik"}]'),
  ('turner23', 'turner', 2023, '{"ru":"Рок-тур","en":"Rock tour","it":"Tour rock"}', 'tour-turner23.jpg', '[{"date":"2023-10-03","city":"Moscow"},{"date":"2023-10-05","city":"Nizhny Novgorod"},{"date":"2023-10-07","city":"Perm"},{"date":"2023-10-09","city":"Izhevsk"},{"date":"2023-10-11","city":"Ekaterinburg"},{"date":"2023-10-19","city":"Krasnodar"}]'),
  ('safina23', 'safina', 2023, '{"ru":"Международный тур","en":"International tour","it":"Tour internazionale"}', 'tour-safina23.jpg', '[{"date":"2023-11-16","city":"Kazan"},{"date":"2023-11-18","city":"Samara"},{"date":"2023-11-20","city":"Saratov"},{"date":"2023-11-22","city":"Nizhny Novgorod"},{"date":"2023-11-24","city":"Tashkent"},{"date":"2023-11-27","city":"Astana"},{"date":"2023-11-29","city":"Almaty"},{"date":"2023-12-01","city":"Baku"},{"date":"2023-12-03","city":"Tbilisi"},{"date":"2023-12-05","city":"Istanbul"},{"date":"2023-12-07","city":"Ankara"},{"date":"2023-12-09","city":"Athens"},{"date":"2023-12-11","city":"Vienna"}]');
