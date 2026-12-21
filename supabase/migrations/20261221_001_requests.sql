-- BS-R37, BS-R38, BS-R39, BS-NF10: заявки с сайта. Аноним может только создавать заявку.
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  phone text check (phone is null or char_length(phone) between 5 and 40),
  email text check (email is null or (char_length(email) <= 120 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  artist text check (artist is null or artist in ('safina', 'turner', 'paciotti')),
  city text check (city is null or char_length(city) <= 80),
  event_date date,
  event_type text check (event_type is null or char_length(event_type) <= 40),
  budget text check (budget is null or char_length(budget) <= 60),
  comment text check (comment is null or char_length(comment) <= 1000),
  lang text not null default 'ru' check (lang in ('ru', 'en', 'it')),
  consent boolean not null check (consent),
  status text not null default 'new' check (status in ('new', 'in_progress', 'closed')),
  admin_note text,
  ip_hash text,
  constraint requests_contact_required check (phone is not null or email is not null)
);

alter table public.requests enable row level security;

revoke all on public.requests from anon, authenticated;
grant insert (name, phone, email, artist, city, event_date, event_type, budget, comment, lang, consent) on public.requests to anon;

create policy requests_insert_anon on public.requests
  for insert to anon
  with check (status = 'new' and admin_note is null);

-- BS-R39: не больше 5 заявок в час с одного адреса. Адрес хранится только как хеш.
create or replace function public.requests_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  forwarded text := coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', 'unknown');
  h text := md5(split_part(forwarded, ',', 1));
begin
  if (select count(*) from public.requests where ip_hash = h and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limit' using errcode = 'P0001';
  end if;
  new.ip_hash := h;
  return new;
end $$;

create trigger requests_guard before insert on public.requests
  for each row execute function public.requests_guard();

revoke execute on function public.requests_guard() from public, anon, authenticated;
