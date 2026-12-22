-- TC-BS-122: вместе с доступом исчезает учётная запись. Запускать в SQL-редакторе Supabase после миграции 011.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: stranger=denied kept=1; owner_mail=owner kept=1; removed=ok kept=0; missing=missing; others=0
do $$
declare r text := ''; n int; total int; begin
  select count(*) into total from auth.users where email not like '%example.invalid';
  insert into public.admins(email, owner) values ('letter-owner@example.invalid', true), ('letter-second@example.invalid', false);
  insert into auth.users(id, email) values (gen_random_uuid(), 'letter-owner@example.invalid'), (gen_random_uuid(), 'Letter-Second@example.invalid');

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"letter-x@example.invalid","amr":[{"method":"otp"}]}', true);
  r := r || 'stranger=' || public.admin_remove('letter-second@example.invalid');
  select count(*) into n from auth.users where lower(email) = 'letter-second@example.invalid'; r := r || ' kept=' || n || '; ';

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"letter-second@example.invalid","amr":[{"method":"otp"}]}', true);
  r := r || 'owner_mail=' || public.admin_remove('letter-owner@example.invalid');
  select count(*) into n from auth.users where lower(email) = 'letter-owner@example.invalid'; r := r || ' kept=' || n || '; ';

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"letter-owner@example.invalid","amr":[{"method":"otp"}]}', true);
  r := r || 'removed=' || public.admin_remove('letter-second@example.invalid');
  select count(*) into n from auth.users where lower(email) = 'letter-second@example.invalid'; r := r || ' kept=' || n || '; ';
  r := r || 'missing=' || public.admin_remove('letter-second@example.invalid') || '; ';
  select total - count(*) into n from auth.users where email not like '%example.invalid'; r := r || 'others=' || n;
  raise exception 'REPORT: %', r;
end $$;
