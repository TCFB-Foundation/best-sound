-- TC-BS-94: кто видит и меняет афишу. Запускать в SQL-редакторе Supabase после миграции 006.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: anon: seen=public write=denied; stranger: seen=public insert=denied update=0;
--            admin: insert=ok update=1 sees_hidden=1 delete=denied bad_date=rejected; anon_hidden=0
do $$
declare r text := ''; n int; total int; new_id text;
begin
  insert into public.admins(email) values ('tours-admin@example.invalid');
  select count(*) into total from public.tours where not hidden and deleted_at is null;

  set local role anon;
  select count(*) into n from public.tours;
  r := r || 'anon: seen=' || case when n = total then 'public' else n::text end;
  begin update public.tours set hidden = true; r := r || ' write=ALLOWED; '; exception when insufficient_privilege then r := r || ' write=denied; '; end;
  reset role;

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"tours-x@example.invalid","amr":[{"method":"otp"}]}', true);
  set local role authenticated;
  select count(*) into n from public.tours;
  r := r || 'stranger: seen=' || case when n = total then 'public' else n::text end;
  begin
    insert into public.tours(artist, year, title, dates) values ('safina', 2030, '{"ru":"x"}', '[{"date":"2030-01-01","city":"Moscow"}]');
    r := r || ' insert=ALLOWED';
  exception when insufficient_privilege then r := r || ' insert=denied'; end;
  update public.tours set hidden = true; get diagnostics n = row_count;
  r := r || ' update=' || n || '; ';

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"tours-admin@example.invalid","amr":[{"method":"otp"}]}', true);
  insert into public.tours(artist, year, title, dates, hidden) values ('safina', 2030, '{"ru":"x"}', '[{"date":"2030-01-01","city":"Moscow"}]', true) returning id into new_id;
  r := r || 'admin: insert=ok';
  update public.tours set year = 2031 where id = new_id; get diagnostics n = row_count;
  r := r || ' update=' || n;
  select count(*) into n from public.tours where id = new_id;
  r := r || ' sees_hidden=' || n;
  begin delete from public.tours where id = new_id; r := r || ' delete=ALLOWED'; exception when insufficient_privilege then r := r || ' delete=denied'; end;
  begin update public.tours set dates = '[{"date":"31.01.2030","city":"Moscow"}]' where id = new_id; r := r || ' bad_date=ACCEPTED'; exception when check_violation then r := r || ' bad_date=rejected'; end;
  reset role;

  set local role anon;
  select count(*) into n from public.tours where id = new_id;
  r := r || '; anon_hidden=' || n;
  reset role;
  raise exception 'REPORT: %', r;
end $$;
