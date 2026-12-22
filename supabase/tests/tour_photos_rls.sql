-- TC-BS-111: кто кладёт своё фото тура. Запускать в SQL-редакторе Supabase после миграции 010.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: anon: upload=denied; stranger: upload=denied; admin: upload=ok tour=ok built=ok bad_photo=rejected bad_focus=rejected bad_path=denied
do $$
declare
  r text := ''; f text := 'tours/00000000-0000-0000-0000-000000000000.webp'; new_id text;
  d jsonb := '[{"date":"2030-01-01","city":"Moscow"}]';
begin
  insert into public.admins(email) values ('tour-photo-admin@example.invalid');
  set local role anon;
  begin insert into storage.objects(bucket_id, name) values ('artists', f); r := 'anon: upload=ALLOWED; '; exception when insufficient_privilege then r := 'anon: upload=denied; '; end;
  reset role;

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"tour-photo-x@example.invalid","amr":[{"method":"otp"}]}', true);
  set local role authenticated;
  begin insert into storage.objects(bucket_id, name) values ('artists', f); r := r || 'stranger: upload=ALLOWED; '; exception when insufficient_privilege then r := r || 'stranger: upload=denied; '; end;

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"tour-photo-admin@example.invalid","amr":[{"method":"otp"}]}', true);
  insert into storage.objects(bucket_id, name) values ('artists', f); r := r || 'admin: upload=ok';
  insert into public.tours(artist, year, title, dates, photo, focus) values ('safina', 2030, '{"ru":"x"}', d, f, '40% 20%') returning id into new_id; r := r || ' tour=ok';
  update public.tours set photo = 'tour-safina27.jpg', focus = null where id = new_id; r := r || ' built=ok';
  begin update public.tours set photo = 'https://example.com/x.jpg' where id = new_id; r := r || ' bad_photo=ACCEPTED'; exception when check_violation then r := r || ' bad_photo=rejected'; end;
  begin update public.tours set focus = '50%;color:red' where id = new_id; r := r || ' bad_focus=ACCEPTED'; exception when check_violation then r := r || ' bad_focus=rejected'; end;
  begin insert into storage.objects(bucket_id, name) values ('artists', 'tours/x.webp'); r := r || ' bad_path=ALLOWED'; exception when insufficient_privilege then r := r || ' bad_path=denied'; end;
  reset role;
  raise exception 'REPORT: %', r;
end $$;
