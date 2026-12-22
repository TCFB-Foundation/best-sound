-- TC-BS-55, TC-BS-56, TC-BS-123: проверка защиты `requests`. Запускать в SQL-редакторе Supabase после миграции 012.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: anon: insert=denied select=denied update=denied delete=denied salt=denied; signed_in: insert=denied select=0 salt=denied;
--            form: insert=ok noconsent/nocontact/long=rejected r1..r4=ok r5=rate_limit r6=rate_limit other=ok; hash: length=64 plain=0 old=0
do $$
declare r text := ''; n int; who text;
begin
  foreach who in array array['anon', 'authenticated'] loop
    perform set_config('request.jwt.claims', '{"role":"authenticated","email":"x@example.invalid","amr":[{"method":"otp"}]}', true);
    execute format('set local role %I', who);
    r := r || case who when 'anon' then 'anon: ' else 'signed_in: ' end;
    begin insert into public.requests(name,email,consent,lang) values ('T','t@example.com',true,'ru'); r := r || 'insert=ALLOWED '; exception when others then r := r || 'insert=denied '; end;
    begin select count(*) into n from public.requests; r := r || 'select=' || n || ' '; exception when others then r := r || 'select=denied '; end;
    if who = 'anon' then
      begin update public.requests set status='closed'; r := r || 'update=ALLOWED '; exception when others then r := r || 'update=denied '; end;
      begin delete from public.requests; r := r || 'delete=ALLOWED '; exception when others then r := r || 'delete=denied '; end;
    end if;
    begin perform value from private.salt; r := r || 'salt=READ; '; exception when others then r := r || 'salt=denied; '; end;
    reset role;
  end loop;

  -- так пишет функция verify-request
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.7, 10.0.0.1"}', true);
  set local role service_role;
  begin insert into public.requests(name,email,consent,consent_version) values ('T','t@example.com',true,'2026-12-22'); r := r || 'form: insert=ok '; exception when others then r := r || 'form: insert=FAIL '||sqlerrm||' '; end;
  begin insert into public.requests(name,email,consent) values ('T','t@example.com',false); r := r || 'noconsent=ALLOWED '; exception when others then r := r || 'noconsent=rejected '; end;
  begin insert into public.requests(name,consent) values ('T',true); r := r || 'nocontact=ALLOWED '; exception when others then r := r || 'nocontact=rejected '; end;
  begin insert into public.requests(name,email,consent,comment) values ('T','t@example.com',true,repeat('x',1001)); r := r || 'long=ALLOWED '; exception when others then r := r || 'long=rejected '; end;
  for i in 1..6 loop
    begin insert into public.requests(name,email,consent) values ('R','r@example.com',true); r := r || 'r'||i||'=ok '; exception when others then r := r || 'r'||i||'='||sqlerrm||' '; end;
  end loop;
  update public.requests set created_at = now() - interval '2 hours' where name = 'T' and email = 't@example.com';
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.8"}', true);
  begin insert into public.requests(name,email,consent) values ('O','o@example.com',true); r := r || 'other=ok; '; exception when others then r := r || 'other='||sqlerrm||'; '; end;
  reset role;
  select max(length(ip_hash)) into n from public.requests where name = 'O'; r := r || 'hash: length=' || n;
  select count(*) into n from public.requests where ip_hash in (md5('203.0.113.7'), encode(sha256('203.0.113.7'), 'hex')); r := r || ' plain=' || n;
  select count(*) into n from public.requests where ip_hash is not null and created_at < now() - interval '1 hour'; r := r || ' old=' || n;
  raise exception 'REPORT: %', r;
end $$;
