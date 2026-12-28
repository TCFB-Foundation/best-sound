-- BS-R94 · UC-BS-41: раз в неделю функция verify-request обращается к Brevo с ключом BREVO_API_KEY.
-- Brevo отключает ключ, если 90 дней не было ни одного успешного обращения: https://help.brevo.com/hc/en-us/articles/40154654965778
-- Порядок важен: сначала выложить новую функцию verify-request, потом применить эту миграцию.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Адрес функции открыт всем, поэтому базу спрашивают, пора ли: чаще раза в сутки ключ не проверяется.
create table private.mail_check (one boolean primary key default true check (one), checked_at timestamptz not null default '-infinity');
alter table private.mail_check enable row level security;
insert into private.mail_check default values;

create function public.mail_check_due() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.mail_check set checked_at = now() where checked_at < now() - interval '1 day';
  return found;
end $$;
revoke all on function public.mail_check_due() from public, anon, authenticated;
grant execute on function public.mail_check_due() to service_role;

-- Понедельник, 09:17 по Москве. Ключ здесь публичный, тот же, что в коде сайта.
select cron.schedule('mail-key-check', '17 6 * * 1', $$
  select net.http_post(
    url := 'https://iplvdbvtgvahbaddcbhu.supabase.co/functions/v1/verify-request',
    headers := '{"Content-Type":"application/json","apikey":"sb_publishable__LfdqYmzk6k5Vf4k3Ubvug_COHaXrAX"}'::jsonb,
    body := '{"check":true}'::jsonb
  )
$$);
