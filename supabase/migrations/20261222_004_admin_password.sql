-- BS-R59: вход администратора по паролю.
-- Пароль принимается только после того, как администратор сам задал его в админке,
-- войдя по ссылке из письма. Чужая учётная запись с почтой администратора прав не получает.
alter table public.admins add column password_ok boolean not null default false;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.admins a,
         jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) m
    where a.email = lower(auth.jwt() ->> 'email')
      and (m ->> 'method' in ('otp', 'magiclink') or (m ->> 'method' = 'password' and a.password_ok))
  );
$$;

-- Админка вызывает её сразу после смены пароля. Включить пароль может только тот, кто уже администратор.
create function public.admin_password_ready() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then return false; end if;
  update public.admins set password_ok = true where email = lower(auth.jwt() ->> 'email');
  return true;
end;
$$;

revoke execute on function public.admin_password_ready() from public, anon;
grant execute on function public.admin_password_ready() to authenticated;
