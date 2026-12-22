-- TC-BS-64, TC-BS-87: права администратора. Запускать в SQL-редакторе Supabase после миграции 004.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: stranger: select=0 update=0 delete=0; password: ready=false select=0 update=0 delete=0;
--            enable: ready=true select=1 update=1; password_ok: select=1 update=1 (удаление у двух последних не пробуем);
--            admin: select=1 update=1 delete=1; у всех other=denied admins=denied; anon: select=denied update=denied
do $$
declare r text := ''; n int; rid uuid;
  who record;
begin
  insert into public.admins(email) values ('rls-admin@example.invalid');
  insert into public.requests(name, email, consent) values ('RLS', 'r@example.com', true) returning id into rid;

  for who in select * from (values
    ('stranger', 'rls-other@example.invalid', 'otp'),
    ('password', 'rls-admin@example.invalid', 'password'),
    ('enable', 'rls-admin@example.invalid', 'otp'),
    ('password_ok', 'rls-admin@example.invalid', 'password'),
    ('admin', 'rls-admin@example.invalid', 'otp') -- последним: он удаляет строку
  ) v(label, email, method) loop
    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'email', who.email, 'amr', json_build_array(json_build_object('method', who.method)))::text, true);
    set local role authenticated;
    r := r || who.label || ':';
    if who.label in ('password', 'enable') then r := r || ' ready=' || public.admin_password_ready(); end if;
    select count(*) into n from public.requests where id = rid; r := r || ' select=' || n;
    update public.requests set status = 'in_progress', admin_note = 'ok' where id = rid; get diagnostics n = row_count; r := r || ' update=' || n;
    begin update public.requests set name = 'x' where id = rid; r := r || ' other=ALLOWED'; exception when insufficient_privilege then r := r || ' other=denied'; end;
    begin perform 1 from public.admins; r := r || ' admins=ALLOWED'; exception when insufficient_privilege then r := r || ' admins=denied'; end;
    if who.label not in ('enable', 'password_ok') then delete from public.requests where id = rid; else delete from public.requests where false; end if; get diagnostics n = row_count; r := r || ' delete=' || n;
    r := r || '; ';
    reset role;
  end loop;

  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  r := r || 'anon:';
  begin perform 1 from public.requests; r := r || ' select=ALLOWED'; exception when insufficient_privilege then r := r || ' select=denied'; end;
  begin update public.requests set status = 'closed'; r := r || ' update=ALLOWED'; exception when insufficient_privilege then r := r || ' update=denied'; end;
  reset role;

  raise exception 'REPORT: %', r;
end $$;
