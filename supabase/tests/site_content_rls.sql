-- TC-BS-99: кто читает и меняет блоки сайта. Запускать в SQL-редакторе Supabase после миграции 008.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: anon: read=ok write=denied; stranger: write=denied update=0 upload=denied;
--            admin: write=ok upload=ok bad_path=denied delete=denied bad_key=rejected long=rejected
do $$
declare r text := ''; n int; file text := 'site/00000000-0000-0000-0000-000000000000.webp';
begin
  insert into public.admins(email) values ('content-admin@example.invalid');
  insert into public.site_content(key, value) values ('testKey', '"x"');

  set local role anon;
  select count(*) into n from public.site_content; r := r || 'anon: read=ok';
  begin insert into public.site_content(key, value) values ('testKey2', '"x"'); r := r || ' write=ALLOWED; '; exception when insufficient_privilege then r := r || ' write=denied; '; end;
  reset role;

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"content-x@example.invalid","amr":[{"method":"otp"}]}', true);
  set local role authenticated;
  begin insert into public.site_content(key, value) values ('testKey2', '"x"'); r := r || 'stranger: write=ALLOWED'; exception when insufficient_privilege then r := r || 'stranger: write=denied'; end;
  update public.site_content set value = '"y"'; get diagnostics n = row_count; r := r || ' update=' || n;
  begin insert into storage.objects(bucket_id, name) values ('artists', file); r := r || ' upload=ALLOWED; '; exception when insufficient_privilege then r := r || ' upload=denied; '; end;

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"content-admin@example.invalid","amr":[{"method":"otp"}]}', true);
  insert into public.site_content(key, value) values ('testKey', '{"ru":"а"}'), ('request.title', null)
    on conflict (key) do update set key = excluded.key, value = excluded.value, updated_at = now();
  r := r || 'admin: write=ok';
  begin insert into storage.objects(bucket_id, name) values ('artists', file); r := r || ' upload=ok'; exception when insufficient_privilege then r := r || ' upload=DENIED'; end;
  begin insert into storage.objects(bucket_id, name) values ('artists', 'site/../x.webp'); r := r || ' bad_path=ALLOWED'; exception when insufficient_privilege then r := r || ' bad_path=denied'; end;
  begin delete from public.site_content; r := r || ' delete=ALLOWED'; exception when insufficient_privilege then r := r || ' delete=denied'; end;
  begin insert into public.site_content(key, value) values ('<b>', '"x"'); r := r || ' bad_key=ACCEPTED'; exception when check_violation then r := r || ' bad_key=rejected'; end;
  begin insert into public.site_content(key, value) values ('testLong', to_jsonb(repeat('x', 13000))); r := r || ' long=ACCEPTED'; exception when check_violation then r := r || ' long=rejected'; end;
  reset role;
  raise exception 'REPORT: %', r;
end $$;
