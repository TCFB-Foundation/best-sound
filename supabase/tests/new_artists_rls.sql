-- TC-BS-103: кто добавляет артистов. Запускать в SQL-редакторе Supabase после миграции 009.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: anon: write=denied; admin: write=ok hide=ok tour=ok upload=ok no_name=rejected no_photo=rejected bad_id=rejected bad_tour=rejected bad_folder=denied; request=ok bad_request=rejected
do $$
declare
  r text := ''; t jsonb := '{"ru":"а","en":"b","it":"c"}'; e jsonb := '{"ru":"","en":"","it":""}';
  a text := 'a-00000000-0000-4000-8000-000000000009';
  p jsonb := jsonb_build_array(jsonb_build_object('src', a || '/00000000-0000-0000-0000-000000000000.webp', 'focus', '50% 30%'));
  d jsonb := '[{"date":"2030-01-01","city":"Moscow"}]';
begin
  insert into public.admins(email) values ('new-artist-admin@example.invalid');
  set local role anon;
  begin insert into public.artists(id, name, genre, description, bio, photos) values (a, 'X', t, t, e, p); r := 'anon: write=ALLOWED; '; exception when insufficient_privilege then r := 'anon: write=denied; '; end;
  reset role;

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"new-artist-admin@example.invalid","amr":[{"method":"otp"}]}', true);
  set local role authenticated;
  insert into public.artists(id, name, genre, description, bio, photos, hidden) values (a, 'X', t, t, e, p, false)
    on conflict (id) do update set name = excluded.name, hidden = excluded.hidden;
  r := r || 'admin: write=ok';
  update public.artists set hidden = true where id = a; r := r || ' hide=ok';
  insert into public.tours(artist, year, title, dates) values (a, 2030, t, d); r := r || ' tour=ok';
  begin insert into storage.objects(bucket_id, name) values ('artists', a || '/00000000-0000-0000-0000-000000000000.webp'); r := r || ' upload=ok'; exception when insufficient_privilege then r := r || ' upload=DENIED'; end;
  begin update public.artists set name = null where id = a; r := r || ' no_name=ACCEPTED'; exception when check_violation then r := r || ' no_name=rejected'; end;
  begin update public.artists set photos = null where id = a; r := r || ' no_photo=ACCEPTED'; exception when check_violation then r := r || ' no_photo=rejected'; end;
  begin insert into public.artists(id, name, genre, description, bio, photos) values ('a-x"><b>', 'X', t, t, e, p); r := r || ' bad_id=ACCEPTED'; exception when check_violation then r := r || ' bad_id=rejected'; end;
  begin insert into public.tours(artist, year, title, dates) values ('nobody', 2030, t, d); r := r || ' bad_tour=ACCEPTED'; exception when check_violation then r := r || ' bad_tour=rejected'; end;
  begin insert into storage.objects(bucket_id, name) values ('artists', 'a-1/00000000-0000-0000-0000-000000000000.webp'); r := r || ' bad_folder=ALLOWED; '; exception when insufficient_privilege then r := r || ' bad_folder=denied; '; end;
  reset role;
  insert into public.requests(name, phone, artist, lang, consent) values ('Проверка', '+79000000000', a, 'ru', true); r := r || 'request=ok';
  begin insert into public.requests(name, phone, artist, lang, consent) values ('Проверка', '+79000000000', 'nobody', 'ru', true); r := r || ' bad_request=ACCEPTED'; exception when check_violation then r := r || ' bad_request=rejected'; end;
  raise exception 'REPORT: %', r;
end $$;
