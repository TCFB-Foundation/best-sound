-- BS-R45: администратор удаляет заявку (отзыв согласия, спам). Удаление безвозвратное.
grant delete on public.requests to authenticated;

create policy requests_delete_admin on public.requests
  for delete to authenticated using ((select public.is_admin()));
