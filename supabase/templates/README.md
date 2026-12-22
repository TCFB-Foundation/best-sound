# Письмо для входа в админку (BS-R62)

`admin-link.html` вставляет владелец: Supabase → Authentication → Emails → Templates.
Нужны два шаблона, текст одинаковый:

- **Magic link or OTP**: адрес уже входил раньше;
- **Confirm sign up**: адрес входит впервые.

Тема письма: `Вход в админку BEST SOUND · Admin sign-in`

`{{ .ConfirmationURL }}` не менять: сюда Supabase подставляет ссылку. Файл в репозитории главный: сначала меняем его, потом вставляем в Supabase.
