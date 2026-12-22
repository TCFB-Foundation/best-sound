-- BS-R61: администраторы видят список администраторов, добавляют и удаляют их.
-- Таблица admins остаётся закрытой: доступ только через эти функции, и каждая сама проверяет право.
alter table public.admins
  add column owner boolean not null default false,
  add column added_at timestamptz not null default now();

-- Владелец: тот, кто был администратором до появления этого раздела. Удалить его через сайт нельзя.
update public.admins set owner = true;

create function public.admin_list()
returns table (email text, owner boolean, me boolean, last_sign_in timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.email, a.owner, a.email = lower(auth.jwt() ->> 'email'), max(u.last_sign_in_at)
  from public.admins a
  left join auth.users u on lower(u.email) = a.email
  where public.is_admin()
  group by a.email, a.owner, a.added_at
  order by a.owner desc, a.added_at, a.email;
$$;

create function public.admin_add(new_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  clean text := lower(trim(new_email));
begin
  if not public.is_admin() then return 'denied'; end if;
  if clean is null or char_length(clean) > 254 or clean !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then return 'bad_email'; end if;
  insert into public.admins (email) values (clean) on conflict (email) do nothing;
  return case when found then 'ok' else 'exists' end;
end;
$$;

-- Доступ пропадает сразу: is_admin() смотрит в таблицу при каждом запросе.
create function public.admin_remove(old_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  clean text := lower(trim(old_email));
begin
  if not public.is_admin() then return 'denied'; end if;
  if clean = lower(auth.jwt() ->> 'email') then return 'self'; end if;
  if exists (select 1 from public.admins a where a.email = clean and a.owner) then return 'owner'; end if;
  delete from public.admins a where a.email = clean;
  return case when found then 'ok' else 'missing' end;
end;
$$;

revoke execute on function public.admin_list(), public.admin_add(text), public.admin_remove(text) from public, anon;
grant execute on function public.admin_list(), public.admin_add(text), public.admin_remove(text) to authenticated;
