-- BS-R40, BS-NF10: админка заявок. Право администратора проверяет база.
-- Почта администратора в репозиторий не кладётся. После миграции выполнить в SQL Editor:
--   insert into public.admins (email) values ('<почта администратора, строчными буквами>');
create table public.admins (
  email text primary key check (email = lower(email))
);

alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- Вход должен быть по ссылке из письма (amr = otp/magiclink): тогда владение почтой доказано.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.email = lower(auth.jwt() ->> 'email'))
     and exists (
       select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) m
       where m ->> 'method' in ('otp', 'magiclink')
     );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.requests
  add constraint requests_admin_note_length check (admin_note is null or char_length(admin_note) <= 2000);

grant select on public.requests to authenticated;
grant update (status, admin_note) on public.requests to authenticated;

create policy requests_select_admin on public.requests
  for select to authenticated using ((select public.is_admin()));

create policy requests_update_admin on public.requests
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
