-- BS-R76: письмо «Доступ открыт» получает только тот, у кого доступ есть.
-- Кабинет просит письмо без создания учётной записи (create_user: false), поэтому записи без доступа не должны оставаться.
create or replace function public.admin_remove(old_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  clean text := lower(trim(old_email));
  gone boolean;
begin
  if not public.is_admin() then return 'denied'; end if;
  if clean = lower(auth.jwt() ->> 'email') then return 'self'; end if;
  if exists (select 1 from public.admins a where a.email = clean and a.owner) then return 'owner'; end if;
  delete from public.admins a where a.email = clean;
  gone := found;
  -- вместе с доступом уходит и учётная запись: пароль и открытые входы больше не нужны
  delete from auth.users u where lower(u.email) = clean;
  return case when gone then 'ok' else 'missing' end;
end;
$$;

-- Записи тех, кто просил письмо, но в списке организаторов его нет.
delete from auth.users u where not exists (select 1 from public.admins a where a.email = lower(u.email));
