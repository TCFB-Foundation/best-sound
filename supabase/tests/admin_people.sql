-- TC-BS-90: кто управляет списком администраторов. Запускать в SQL-редакторе Supabase после миграции 005.
-- Ничего не сохраняет: в конце специально бросается исключение с отчётом.
-- Ожидается: stranger: list=0 add=denied remove=denied; owner: add=ok again=exists bad=bad_email self=self seen=1;
--            second: list=1 remove_owner=owner; removed: list=0 add=denied; table=denied; anon=denied
do $$
declare r text := ''; n int;
begin
  insert into public.admins(email, owner) values ('people-owner@example.invalid', true);

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"people-x@example.invalid","amr":[{"method":"otp"}]}', true);
  set local role authenticated;
  select count(*) into n from public.admin_list();
  r := r || 'stranger: list=' || n || ' add=' || public.admin_add('people-x@example.invalid') || ' remove=' || public.admin_remove('people-owner@example.invalid') || '; ';

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"people-owner@example.invalid","amr":[{"method":"otp"}]}', true);
  r := r || 'owner: add=' || public.admin_add('  People-Second@Example.invalid ') || ' again=' || public.admin_add('people-second@example.invalid')
    || ' bad=' || public.admin_add('no at sign') || ' self=' || public.admin_remove('PEOPLE-owner@example.invalid');
  select count(*) into n from public.admin_list() where email = 'people-second@example.invalid' and not owner and not me and last_sign_in is null;
  r := r || ' seen=' || n || '; ';

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"people-second@example.invalid","amr":[{"method":"otp"}]}', true);
  select count(*) into n from public.admin_list() where me;
  r := r || 'second: list=' || n || ' remove_owner=' || public.admin_remove('people-owner@example.invalid') || '; ';

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"people-owner@example.invalid","amr":[{"method":"otp"}]}', true);
  r := r || 'remove=' || public.admin_remove('people-second@example.invalid') || ' again=' || public.admin_remove('people-second@example.invalid') || '; ';

  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"people-second@example.invalid","amr":[{"method":"otp"}]}', true);
  select count(*) into n from public.admin_list();
  r := r || 'removed: list=' || n || ' add=' || public.admin_add('people-third@example.invalid') || '; ';
  begin update public.admins set owner = true; r := r || 'table=ALLOWED; '; exception when insufficient_privilege then r := r || 'table=denied; '; end;
  reset role;

  set local role anon;
  begin perform public.admin_list(); r := r || 'anon=ALLOWED'; exception when insufficient_privilege then r := r || 'anon=denied'; end;
  reset role;
  raise exception 'REPORT: %', r;
end $$;
