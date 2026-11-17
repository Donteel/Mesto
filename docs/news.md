# Новости

Публичные адреса: /ru/news и /he/news. Пункт «Новости» находится в общем меню. Чтение доступно без регистрации. Лента показывает по 10 новостей, сначала свежие; у каждой новости есть отдельная страница /[locale]/news/[uuid].

## Управление

Существующий администратор открывает «Управление новостями» в кабинете или панели администрирования: /[locale]/admin/news. Обычные пользователи не видят эти ссылки, формы, черновики и кнопки управления. На публичной ленте и странице новости управляющих элементов нет даже у администратора.

Заполните русскую и ивритскую версии: для каждой заголовок до 180 символов и текст до 20 000. Частичный непустой черновик сохраняется, но публикация разрешена только после заполнения всех четырёх полей. «Сохранить черновик» сохраняет приватную версию; «Опубликовать» атомарно обновляет публичный снимок. Если новость уже опубликована, сохранение черновика не изменит её публичную версию. «Снять с публикации» сохраняет черновик и закрывает публичный адрес. Удаление требует отдельного подтверждения и удаляет также публичный снимок.

Повторная публикация сохраняет первоначальную дату, повторная публикация после снятия получает новую дату. Интерфейс переведён на русский и иврит с RTL; администратор задаёт обе версии, читатель видит версию выбранного языка сайта. При переключении языка сохраняется id новости; заголовок и описание страницы также меняются. Старые снимки без иврита сохраняют прежний текст до перевода и повторной публикации. Автоматического перевода нет. Текст выводится как обычный текст с переносами, HTML не выполняется.

## Права и хранение

Миграции: supabase/migrations/20261117000100_news.sql и supabase/migrations/20261117000200_news_conflict_status.sql и supabase/migrations/20261117000300_bilingual_news.sql. news_posts содержит черновики; published_news — публичные снимки без идентификаторов авторов и персональных данных. Публичные страницы читаются анонимным клиентом. Все административные страницы проверяют requireAdmin до вывода содержимого, каждое Server Action проверяет его повторно. Неавторизованному посетителю показывается вход; обычный пользователь получает 404.

RLS разрешает чтение черновиков только admin. Клиентским ролям запрещены прямые INSERT/UPDATE/DELETE обеих таблиц. RPC admin_save_news и admin_manage_news повторно проверяют private.is_admin, валидируют вход и блокируют строку на время операции. Ревизия защищает от перезаписи из устаревшей вкладки; при конфликте текст формы остаётся доступен для копирования. Отзыв роли прекращает доступ из уже открытого редактора. Роли назначаются существующим доверенным способом из docs/administration.md.

## Подключение и проверки

Примените новую миграцию стандартным процессом проекта до выкладки приложения; миграция добавляет таблицы/функции и не требует сброса базы. В этой задаче рабочая/удалённая база не изменялась.

- pnpm test — unit-проверки, включая 4 проверки валидации новостей.
- pnpm test:db — все SQL-проверки, включая 31 проверку новостей: публичное чтение, приватность черновиков, запреты записи, отзыв роли, ревизии, публикация и удаление.
- pnpm test:news — два браузерных сценария с локальным Supabase на 127.0.0.1:54321, тестовыми аккаунтами и уборкой только своих записей. Перед запуском нужны локальный Supabase, применённые миграции и production build.
- pnpm typecheck, pnpm lint, pnpm build.

## Результат проверки 2026-11-17

94 unit-теста, все SQL-наборы (239 assertions, включая 31 для новостей), типы, lint и production build прошли. Код просмотрен отдельным reviewer; блокирующих дефектов не найдено.

Полноценный запуск с настоящим Supabase не выполнен: локальный сервис недоступен, Docker/Podman отсутствует. Для проверки интерфейса временный loopback HTTP-стенд заменял ответы Auth/PostgREST в памяти; production build и реальные Server Actions оставались без изменений. На нём пройдены оба браузерных сценария: весь жизненный цикл, отсутствие административных элементов у читателя, запрет административных маршрутов обычному пользователю, устаревший редактор и отзыв роли. Проверены desktop и мобильный иврит без горизонтального переполнения. Один запуск Chromium потребовал повтора из-за EPERM/Windows process crash; аналогичные непостоянные падения наблюдались до изменений. Тестовый стенд после проверки остановлен.

Остаётся проверить интеграцию Auth/PostgREST с настоящим Supabase после применения миграции. В частности, обратную связь published_news(id), одновременные транзакции и пагинацию на большом наборе текущий браузерный прогон с настоящей базой не подтверждает.

## Production deployment 2026-11-17

- Deployed commit/image 7695318 to 155.212.210.218; current release /opt/mesto/releases/7695318, container 7695318-app-1, loopback port 3108. Health: running/healthy, restart policy unless-stopped.
- Applied additive migrations 20261117000100_news and 20261117000200_news_conflict_status transactionally with migration history. A private data snapshot and original migration history were saved outside Git before changes.
- Real Supabase/PostgREST verification uncovered delayed responses for SQLSTATE 40001 revision conflicts. A regression assertion first failed (expected PT409, received 40001). The follow-up migration preserves authorization/locking/snapshots and uses PT409; the same raw RPC then returned HTTP 409 in 141 ms. Server action accepts both codes. All 239 SQL assertions pass; fresh reviewer found no defects in the fix.
- The actual candidate build against the production Supabase passed both disposable-account browser scenarios: full draft/publish/edit/unpublish/delete lifecycle, no reader administration, ordinary-user 404s, old-editor conflict, role revocation, mobile Hebrew/RTL. Chromium had an OS Target crashed failure; the lifecycle completed on retry. No fixture backend was used in this production check.
- After proxy activation, external HTTPS: /api/health, /ru/news, /he/news, /ru and /he return 200. Anonymous /ru/admin/news redirects 307 to login; unknown public news returns 404. Public HTML contains no title form or publish button.
- All own temporary accounts/news removed. Existing counts remain 11 users and 7 profiles; one existing confirmed account received admin at the user's explicit request. No real profile/account content was edited.
- Previous image mesto:57e6365 and container 41f7e84-app-1 retained, stopped after successful activation. Proxy backup: /opt/mesto/proxy/Caddyfile.before-7695318. Rollback: start the old container, restore that Caddyfile, reload Caddy, restore current symlink to /opt/mesto/releases/57e6365. Additive news tables can remain.
- Production env mode 600 now records MESTO_IMAGE_TAG=7695318 and MESTO_PORT=3108 so compose recreates the correct release. Remote GitHub push/CI was not part of this deployment.

## Bilingual news production release — 2026-11-17

- Released image/commit ce2f073 on 155.212.210.218. Current /opt/mesto/releases/ce2f073; container ce2f073-app-1; loopback 3109. Server build/typecheck passed, container running/healthy with unless-stopped.
- Applied migration 20261117000300_bilingual_news transactionally with migration history. Existing news data saved privately outside Git first; original RU content/snapshots preserved.
- 96 unit tests, TypeScript, lint, 253 SQL assertions (45 news) pass, including both-version publication gate, legacy RPC enforcement, Unicode whitespace and migration preservation. Fresh review found the whitespace gap; failing SQL regression added, trim aligned with ECMAScript, suite green.
- Real Supabase candidate browser lifecycle passed in 49.5s: partial Russian draft, blocked incomplete publication with retained text, RU/HE publication, language switch keeping id, Hebrew feed/detail and metadata, private draft edits, stale revision conflict, unpublish/delete and mobile HE/RTL. Revoked-role scenario passed separately on retry. Some Windows Chromium starts crashed before the scenario; no failing assertions were disabled.
- Activated Caddy to 3109; external /api/health, /ru/news, /he/news, /ru, /he return200; anonymous admin route redirects307 to login. Own temporary accounts and news removed: 11 users,7 profiles,0 news; existing one admin unchanged.
- Previous release7695318 retained and container stopped. Rollback: start7695318-app-1, restore /opt/mesto/proxy/Caddyfile.before-ce2f073, reload Caddy and restore current symlink to /opt/mesto/releases/7695318. Additive migration can remain; old RPC is compatible and enforces complete translations for publication.
- Production env mode600 records MESTO_IMAGE_TAG=ce2f073 and MESTO_PORT=3109. Source changes committed locally; no GitHub push/CI was requested.
