-- TC-BS-147: проверка миграции 013. Запускать в SQL-редакторе Supabase. Ничего не сохраняет: в конце исключение с отчётом.
-- Ожидается: anon=denied signed_in=denied first=t again=f nextday=t job=1
do $$
declare r text := ''; ok boolean; n int; who text;
begin
  foreach who in array array['anon', 'authenticated'] loop
    execute format('set local role %I', who);
    begin perform public.mail_check_due(); r := r || who || '=ALLOWED '; exception when others then r := r || case who when 'anon' then 'anon' else 'signed_in' end || '=denied '; end;
    reset role;
  end loop;
  update private.mail_check set checked_at = '-infinity';
  set local role service_role;
  select public.mail_check_due() into ok; r := r || 'first=' || ok::text::char(1);
  select public.mail_check_due() into ok; r := r || ' again=' || ok::text::char(1);
  reset role;
  update private.mail_check set checked_at = now() - interval '25 hours';
  set local role service_role;
  select public.mail_check_due() into ok; r := r || ' nextday=' || ok::text::char(1);
  reset role;
  select count(*) into n from cron.job where jobname = 'mail-key-check' and active; r := r || ' job=' || n;
  raise exception 'REPORT: %', r;
end $$;
