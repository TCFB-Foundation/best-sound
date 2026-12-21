-- TC-BS-55, TC-BS-56: проверка защиты `requests` от имени анонимного пользователя.
-- Запускать в SQL-редакторе Supabase. Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: insert=ok; select=denied; update=denied; delete=denied; noconsent/nocontact/long/spoofstatus/spoofip=rejected; r1..r4=ok, r5 и r6=rate_limit
-- (первая вставка тоже считается в лимит 5 заявок в час).
do $$
declare r text := ''; n int;
begin
  set local role anon;
  begin insert into public.requests(name,email,consent,lang) values ('T','t@example.com',true,'ru'); r := r || 'insert=ok; '; exception when others then r := r || 'insert=FAIL '||sqlerrm||'; '; end;
  begin select count(*) into n from public.requests; r := r || 'select=rows '||n||'; '; exception when others then r := r || 'select=denied; '; end;
  begin update public.requests set status='closed'; get diagnostics n = row_count; r := r || 'update=rows '||n||'; '; exception when others then r := r || 'update=denied; '; end;
  begin delete from public.requests; get diagnostics n = row_count; r := r || 'delete=rows '||n||'; '; exception when others then r := r || 'delete=denied; '; end;
  begin insert into public.requests(name,email,consent) values ('T','t@example.com',false); r := r || 'noconsent=ALLOWED; '; exception when others then r := r || 'noconsent=rejected; '; end;
  begin insert into public.requests(name,consent) values ('T',true); r := r || 'nocontact=ALLOWED; '; exception when others then r := r || 'nocontact=rejected; '; end;
  begin insert into public.requests(name,email,consent,comment) values ('T','t@example.com',true,repeat('x',1001)); r := r || 'long=ALLOWED; '; exception when others then r := r || 'long=rejected; '; end;
  begin insert into public.requests(name,email,consent,status) values ('T','t@example.com',true,'closed'); r := r || 'spoofstatus=ALLOWED; '; exception when others then r := r || 'spoofstatus=rejected; '; end;
  begin insert into public.requests(name,email,consent,ip_hash) values ('T','t@example.com',true,'x'); r := r || 'spoofip=ALLOWED; '; exception when others then r := r || 'spoofip=rejected; '; end;
  for i in 1..6 loop
    begin insert into public.requests(name,email,consent) values ('R','r@example.com',true); r := r || 'r'||i||'=ok '; exception when others then r := r || 'r'||i||'='||sqlerrm||' '; end;
  end loop;
  raise exception 'REPORT: %', r;
end $$;
