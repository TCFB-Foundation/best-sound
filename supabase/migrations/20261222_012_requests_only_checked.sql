-- BS-R77: заявка попадает в базу только через функцию verify-request, то есть после проверки «вы человек».
-- Раньше аноним мог писать в таблицу напрямую, а адрес для лимита подделывался заголовком X-Forwarded-For.
-- Порядок важен: сначала выложить новую функцию verify-request, потом применить эту миграцию.
drop policy requests_insert_anon on public.requests;
revoke insert (name, phone, email, artist, city, event_date, event_type, budget, comment, lang, consent) on public.requests from anon;

-- Какой текст согласия видел человек (152-ФЗ, ст. 9: согласие должен доказать оператор).
alter table public.requests add column consent_version text check (consent_version ~ '^\d{4}-\d{2}-\d{2}$');

-- Адресов IPv4 всего четыре миллиарда, поэтому простой хеш легко перебрать. Соль не выходит из базы.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.salt (value text not null default gen_random_uuid()::text || gen_random_uuid()::text);
alter table private.salt enable row level security;
insert into private.salt default values;

create or replace function public.requests_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  forwarded text := coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', 'unknown');
  h text;
begin
  select encode(sha256(convert_to(s.value || trim(split_part(forwarded, ',', 1)), 'UTF8')), 'hex') into h from private.salt s;
  perform pg_advisory_xact_lock(hashtext(h)); -- несколько заявок сразу не проскочат мимо счёта
  if (select count(*) from public.requests where ip_hash = h and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limit' using errcode = 'P0001';
  end if;
  -- хеш нужен один час, дальше он не хранится
  update public.requests set ip_hash = null where ip_hash is not null and created_at < now() - interval '1 hour';
  new.ip_hash := h;
  return new;
end $$;
