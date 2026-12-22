-- TC-BS-96: кто читает и меняет артистов и кладёт фото. Запускать в SQL-редакторе Supabase после миграции 007.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: anon: read=ok write=denied upload=denied; stranger: write=denied update=0 upload=denied;
--            admin: write=ok update=1 upload=ok bad_path=denied other_bucket=denied delete=denied bad_text=rejected bad_photo=rejected foreign_photo=rejected
do $$
declare
  r text := ''; n int;
  t jsonb := '{"ru":"а","en":"b","it":"c"}';
  file text := 'safina/00000000-0000-0000-0000-000000000000.webp';
begin
  insert into public.admins(email) values ('artists-admin@example.invalid');
  delete from public.artists;

  set local role anon;
  select count(*) into n from public.artists; r := r || 'anon: read=ok';
  begin insert into public.artists(id, genre, description, bio) values ('safina', t, t, t); r := r || ' write=ALLOWED'; exception when insufficient_privilege then r := r || ' write=denied'; end;
  begin insert into storage.objects(bucket_id, name) values ('artists', file); r := r || ' upload=ALLOWED; '; exception when insufficient_privilege then r := r || ' upload=denied; '; end;
  reset role;

  insert into public.artists(id, genre, description, bio) values ('turner', t, t, t);
  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"artists-x@example.invalid","amr":[{"method":"otp"}]}', true);
  set local role authenticated;
  begin insert into public.artists(id, genre, description, bio) values ('safina', t, t, t); r := r || 'stranger: write=ALLOWED'; exception when insufficient_privilege then r := r || 'stranger: write=denied'; end;
  update public.artists set genre = t; get diagnostics n = row_count; r := r || ' update=' || n;
  begin insert into storage.objects(bucket_id, name) values ('artists', file); r := r || ' upload=ALLOWED; '; exception when insufficient_privilege then r := r || ' upload=denied; '; end;

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"artists-admin@example.invalid","amr":[{"method":"otp"}]}', true);
  -- так же пишет кабинет: вставка с заменой (upsert)
  insert into public.artists(id, genre, description, bio, photos) values ('turner', t, t, t, '[{"src":"turner-card.jpg","focus":"42% 12%"}]')
    on conflict (id) do update set id = excluded.id, genre = excluded.genre, description = excluded.description, bio = excluded.bio, photos = excluded.photos, updated_at = now();
  r := r || 'admin: write=ok';
  update public.artists set photos = jsonb_build_array(jsonb_build_object('src', 'turner/00000000-0000-0000-0000-000000000000.webp', 'focus', '50% 100%')) where id = 'turner';
  get diagnostics n = row_count; r := r || ' update=' || n;
  begin insert into storage.objects(bucket_id, name) values ('artists', file); r := r || ' upload=ok'; exception when insufficient_privilege then r := r || ' upload=DENIED'; end;
  begin insert into storage.objects(bucket_id, name) values ('artists', 'safina/x.html'); r := r || ' bad_path=ALLOWED'; exception when insufficient_privilege then r := r || ' bad_path=denied'; end;
  begin insert into storage.objects(bucket_id, name) values ('other', file); r := r || ' other_bucket=ALLOWED'; exception when insufficient_privilege or foreign_key_violation then r := r || ' other_bucket=denied'; end;
  begin delete from public.artists; r := r || ' delete=ALLOWED'; exception when insufficient_privilege then r := r || ' delete=denied'; end;
  begin update public.artists set bio = '{"ru":"","en":"b","it":"c"}'; r := r || ' bad_text=ACCEPTED'; exception when check_violation then r := r || ' bad_text=rejected'; end;
  begin update public.artists set photos = '[{"src":"https://evil.example/x.jpg","focus":"1% 1%"}]'; r := r || ' bad_photo=ACCEPTED'; exception when check_violation then r := r || ' bad_photo=rejected'; end;
  begin update public.artists set photos = '[{"src":"safina-card.jpg","focus":"1% 1%"}]' where id = 'turner'; r := r || ' foreign_photo=ACCEPTED'; exception when check_violation then r := r || ' foreign_photo=rejected'; end;
  reset role;
  raise exception 'REPORT: %', r;
end $$;
