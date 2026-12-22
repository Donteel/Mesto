# Новости

Публичные адреса: /ru/news и /he/news. Пункт «Новости» находится в общем меню. Чтение доступно без регистрации. Лента показывает по 10 новостей, сначала свежие; у каждой новости есть отдельная страница /[locale]/news/[uuid].

## Новости в ленте

Опубликованная новость сама появляется в ленте (`/[locale]/feed`) на языке
страницы как пост «Команды Mesto»: заголовок, начало текста и первая картинка
статьи. Карточка читает саму новость, копии нет: правка и снятие с публикации
сразу видны в ленте. Самая новая новость 14 дней стоит первой, остальные идут по
одной после каждых пяти карточек постов, а на последней странице — хотя бы одна.
В фильтре «Акции» новостей нет. Правила — `src/features/news/feed.ts`.

## Ежедневные посты Команды Mesto

Посты с картинкой на русском и иврите публикует workflow `Publish news`
(`.github/workflows/publish-news.yml`), без входа в админку. Пост — папка
`content/news/<дата-тема>/` в любом коммите репозитория (в main её вливать не
нужно):

- `post.json`: `id` (новый UUID) и версии `ru` и `he`, в каждой `title`,
  `content` (узлы статьи: `paragraph`, `heading`, списки, ссылки) и `image.alt`;
- `ru.jpg` и `he.jpg`, 1600×900.

Запуск: `gh api -X POST repos/Donteel/Mesto/actions/workflows/publish-news.yml/dispatches -f ref=main -f 'inputs[commit]=<полный SHA>' -f 'inputs[folder]=content/news/<папка>'`.

`/api/internal/news` проверяет подписанный GitHub токен запуска: этот
репозиторий, этот workflow, ветка main (`src/features/news/github-token.ts`).
Паролей нет. Картинка встаёт над текстом. Повтор с тем же `id` ничего не меняет,
за сутки выходит не больше трёх новостей (RPC `publish_team_news`). Изменить,
снять или удалить пост можно в админке, как обычную новость.

## Управление

### Редактор статей с изображениями — 2026-11-22

Новый редактор открывается по тем же административным адресам. Переключайте вкладки русского и иврита: текст другой версии остаётся в редакторе. Заголовок растёт по высоте, основной текст поддерживает жирное/курсивное начертание, подзаголовки, списки, цитаты и ссылки. «Добавить изображение» вставляет фотографию в текущую позицию между абзацами; в середине абзаца текст разделяется. У фотографии есть подпись, описание для доступности и кнопки перемещения/удаления. «Изображения этой новости» позволяет вставить уже загруженный файл, в том числе во второй языковой версии. «Предпросмотр» показывает текущую несохранённую статью без изменения публичного снимка.

Форматы: JPEG, PNG и WebP; исходный файл до 10 МиБ и 20 миллионов пикселей, до 20 изображений на языковую версию. Подписи/описания — до 500 символов, заголовок — до 180, основной текст — до 20 000. На сервере файл преобразуется в WebP с максимальной стороной 1600 px, без обрезки/увеличения, с исправлением ориентации и удалением метаданных. HEIC, GIF, SVG и видео не поддерживаются. Загрузка блокирует сохранение до завершения; ошибка не очищает текст. При уходе с несохранёнными изменениями есть предупреждение браузера (для ссылок и закрытия/перезагрузки страницы; перехват Back зависит от браузера).

Для новой версии нужна **аддитивная миграция `20261122000400_news_editor.sql` до выкладки кода**. Она добавляет `document_ru/document_he`, технические черновики для первой загрузки, `news_assets`, `news_asset_refs`, RPC и приватный bucket `news-images`. Публикация атомарно копирует документы и ссылки на файлы; черновые правки не меняют публичные снимки. Старые новости без документов читаются как обычный текст и открываются в новом редакторе. Старые RPC отклоняют запись в уже структурированную статью, чтобы старая вкладка не затёрла форматирование.

Файлы черновиков закрыты RLS. `/api/news/images/[uuid]` отдаёт WebP без подписанных URL, с повторной проверкой доступа в Storage. Опубликованное изображение отдаётся с `public, max-age=300` и ETag (повторный запрос после 5 минут снова проверяет публикацию и получает 304 без скачивания из Storage); черновики — `private, no-store`. После снятия с публикации/удаления новые запросы к файлу закрываются; уже полученные браузером копии живут не дольше 5 минут кэша. Изображение, удалённое только из черновика, сохраняется, пока используется публичным снимком или другой языковой версией.

На новость выделяется до 60 загруженных/ожидающих файлов, чтобы удаление блоков не позволяло обходить лимит хранения. Очистка сначала атомарно помечает неиспользуемые файлы старше 24 часов как `deleting`, запрещая их повторное прикрепление, затем удаляет байты и метаданные. Выполняется при загрузках и управляющих действиях; для регулярной уборки без активности предусмотрена команда `pnpm news:cleanup` в окружении сервера. Её можно запускать ежедневно планировщиком при выкладке; планировщик и рабочая база в этой задаче не изменяются. Неудачные удаления повторяются. Технический пустой черновик после прерванной первой загрузки остаётся в админке и может быть удалён администратором.

Новые проверки: `tests/unit/news-document.test.ts`, `news-editor-transactions.test.ts`, `news-image-input.test.ts`, `news-upload-cleanup.test.ts`; SQL `tests/database/news-editor.sql` входит в `pnpm test:db`, браузерный `tests/e2e/news-editor.spec.ts` — в `pnpm test:news`. SQL выполняется на настоящем Postgres-движке PGlite с фикстурами Auth/Storage; отдельно нужна интеграция с настоящим Supabase.

### Проверка редактора на локальном стенде

Браузерный прогон 2026-11-22: настоящие страницы Next.js, Server Actions, SQL-миграции и RPC в одноразовом PGlite, Auth/Storage заменены loopback-фикстурами. Пройдены создание, фото между абзацами, подпись/alt, перемещение вверх/вниз, предпросмотр, смена языка, повторное использование файла, публикация, повторное открытие, сохранение черновика без изменения снимка, мобильный иврит 375×812 и закрытие публичного доступа к фото после снятия с публикации. Ошибок приложения в консоли нет. Проверены desktop 1365×1000 и мобильный RTL; скриншоты сохранены вне репозитория. Browser plugin недоступен, использован Playwright. Это проверяет приложение и SQL, но не интеграцию с настоящими GoTrue/PostgREST/Storage или реальную параллельность транзакций. Рабочая база и сервер не изменялись.

### Прежний текстовый редактор (история)

Исправление подтверждения сохранения: при повторном сохранении того же адреса Next.js сохранял прокрутку возле фотографии, а сообщение оставалось выше экрана, хотя запись в БД обновлялась. Теперь подтверждение сохранения/публикации закреплено сверху страницы редактора. Регрессия проверяет `toBeInViewport()` после повторного сохранения длинной статьи, а не только присутствие сообщения в DOM.

Результаты новой версии: дополнительные браузерные сценарии подтвердили нумерованные списки, сохранение текста при неверном формате файла и сетевой ошибке, повторное открытие статьи и конфликт старой вкладки без очистки текста. Unit: 229/229. SQL: 31 новая проверка редактора и все прежние наборы проходят. Lint и типы проходят; production build проходит с `CIRCLE_NODE_TOTAL=2`. В Windows процессы иногда падали с 3221225477/EPERM до выполнения проверок; уменьшение числа worker и повтор запусков дали успешные проверки без отключения утверждений.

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
