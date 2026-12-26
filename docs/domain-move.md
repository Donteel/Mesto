# Переезд с mesto-dev.com на mesto.co.il

Основной адрес: `https://mesto.co.il`. `www` и прежний домен отвечают 301 на тот же
путь нового адреса. Прежний домен продлевать: на него ведут визитки, посты и Google.

## Порядок

Шаги 1–4 ничего не меняют для посетителей. Объединять PR с новым адресом только
после шага 4: merge в main сразу запускает выпуск.

1. DNS в MyNames: `A @ 80.247.207.221`, `CNAME www mesto.co.il`.
2. Supabase → Authentication → URL Configuration → Redirect URLs: добавить
   `https://mesto.co.il/auth/callback**`, старый адрес оставить.
3. Google Cloud → Clients → Web-клиент → Authorized JavaScript origins: добавить
   `https://mesto.co.il`; Branding → Authorized domains: `mesto.co.il`.
4. На сервере сохранить копии Caddyfile и `.env.production`. Добавить в Caddy
   блоки `mesto.co.il` и `www.mesto.co.il` (deploy/Caddyfile), пока без редиректа
   старого домена. Проверить `caddy validate`, выпуск сертификата и `/api/health`.
   Убедиться, что `mesto-switch.sh` меняет порт во всех блоках и что
   `auto-deploy.sh` не проверяет здоровье через редирект.
5. Переключение: `NEXT_PUBLIC_SITE_URL=https://mesto.co.il` в `.env.production`,
   затем merge. Адрес встраивается при сборке, нужен новый выпуск.
6. Сразу после выпуска включить 301 со старого домена. Исключения —
   `/api/telegram/webhook` и `/api/health`. Перенести webhook бота на новый адрес.
7. Supabase → Site URL: `https://mesto.co.il`. Проверить ссылки в шаблонах писем.
8. Search Console: добавить mesto.co.il, подтвердить TXT-записью, отправить
   sitemap, в старом ресурсе запустить «Изменение адреса». Запустить IndexNow с `all`.

## Что заметят пользователи

Cookie привязаны к домену, поэтому всем нужно один раз войти заново. Значок
сайта на экране телефона стоит добавить заново с нового адреса.

Письма продолжают уходить с `noreply@mesto-dev.com`: домен подтверждён в Resend.
Почта переносится отдельно, MX и SPF старого домена не трогать.

## Откат

Вернуть копии Caddyfile и `.env.production` и собрать выпуск заново.
Браузеры запоминают 301, поэтому включать его только после проверки нового адреса.
