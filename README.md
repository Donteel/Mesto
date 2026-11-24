# Mesto

MVP платформы профилей специалистов в Израиле и общего каталога.

Стек: Next.js App Router, TypeScript strict, Tailwind CSS, shadcn/ui,
Supabase PostgreSQL/Auth/Storage, Zod. Основной язык — русский; второй — иврит с RTL.

Инфраструктура приложения готова: Next.js 16, React 19, TypeScript strict,
Tailwind 4, базовая конфигурация shadcn/ui и Button, русская/ивритская оболочки.
SQL-схема и RLS проходят 175 проверок на PGlite; новые функции переписки проверены на локальном Supabase.
Работают регистрация с подтверждением email, вход/выход, восстановление пароля
и защищённый кабинет на русском и иврите. Работает редактор черновика с аватаром,
обложкой и приватным предпросмотром. Работают публикация, публичная страница и SEO. Работает каталог с поиском и фильтрами.
Работает личная переписка клиентов и мастеров с непрочитанными, блокировкой и ограничениями отправки.
Настоящие секреты в репозиторий не добавляются.

## Локальный запуск

Нужны Node.js 24.22.1 и pnpm 11.25.0 (версии зафиксированы в проекте).

```sh
pnpm install --frozen-lockfile
pnpm db:start
pnpm db:env --uploads
pnpm dev
```

Откройте http://127.0.0.1:3000/ru или http://127.0.0.1:3000/he.
Письма доступны в локальном Mailpit: http://127.0.0.1:54324.
`db:env --uploads` создаёт `.env.local` с локальным URL, publishable key и server-only
ключом Storage; существующий локальный файл дополняет только отсутствующим серверным
ключом. Для собственного проекта используйте `.env.example`.
Оболочка работает без Supabase; для авторизации требуется доступный Auth.
Переменные проверяются без вывода их значений в ошибках.
Проверку env выполняет server-only модуль `src/lib/env.ts`.

## Проверки

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:db
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm exec playwright test header.spec.ts appearance.spec.ts interface.spec.ts
pnpm test:auth
pnpm test:profiles
pnpm test:setup
pnpm test:publication
pnpm test:catalog
pnpm test:catalog:db
pnpm test:admin
pnpm test:works
pnpm test:messages
pnpm test:account
pnpm test:locations
pnpm test:hours
pnpm test:theme
pnpm test:visitor-city
pnpm test:container
```

E2E самостоятельно собирает отдельное приложение в `.next/e2e` и запускает его
на `127.0.0.1:3000`. Старый сервер или обычная production-сборка не используются.
Адреса приложения и Supabase проверяются до запуска тестов: удалённая база,
включая рабочую, запрещена. Для интеграционных тестов сначала запустите локальный
Supabase и выполните `pnpm db:env --uploads`; для UI без базы используются
нерабочие локальные ключи. Исходящая почта Resend в тестовом приложении отключена.
CI выполняет эти же проверки на Linux.

Рабочий сайт проверяется только чтением: `pnpm test:production:read-only`.
Команда выполняет GET без JavaScript, cookies, ключей Auth и событий аналитики.
Не запускайте старые скрипты из кэша выпусков: они создавали проверочные аккаунты
в рабочей базе и загрязняли счётчики даже после удаления аккаунтов.
Команда `pnpm format` форматирует исходники.

ESLint 9 и TypeScript 5.9 закреплены из-за peer-ограничений плагинов Next.js;
ESLint 9 уже помечен upstream как неподдерживаемый. Обновление до 10 требует
совместимых версий плагинов. Для глобального 404 при корневом `[locale]` layout
включён экспериментальный `globalNotFound`; его поведение покрыто E2E.

- [Перенос разработки на другой ПК: инструкция для Codex](docs/codex-handoff.md)
- [Архитектура и структура каталогов](docs/architecture.md)
- [Схема данных и модель доступа](docs/database.md)
- [Этапы разработки и критерии готовности](docs/implementation-plan.md)
- [Порядок подготовки постоянного запуска](docs/release-runbook.md)
- [Сборка контейнера и постоянное размещение](docs/deployment.md)
- [Результат технического аудита MVP](docs/release-audit-2026-10-29.md)
- [Миграции и проверка безопасности БД](docs/database-testing.md)
- [Авторизация, почта и особенности локальной среды](docs/authentication.md)
- [Редактор черновика и обработка изображений](docs/profile-editor.md)
- [Портфолио: фото и видео работ](docs/portfolio.md)
- [Личный кабинет и отдельная переписка](docs/account.md)
- [Настройки сайта и расширение раздела](docs/settings.md)
- [Сообщения клиентам и мастерам](docs/messaging.md)
- [Публикация и публичные страницы](docs/publication.md)
- [Каталог, поиск и пагинация](docs/catalog.md)
- [Справочник категорий услуг](docs/service-categories.md)
- [Города, зоны и территория работы](docs/service-areas.md)
- [Настраиваемый график работы](docs/working-hours.md)
- [Административная панель и назначение роли](docs/administration.md)
- [Визуальный стиль и оформление](docs/visual-style.md)
- [Светлая и тёмная тема](docs/theme.md)
- [Временный публичный тест и остановка](docs/temporary-preview.md)

Локальный аудит MVP завершён. Следующий этап — постоянное окружение, почта и проверка выпуска по docs/release-runbook.md.
К следующему крупному этапу переходим только после проверки текущего;
недоступные проверки фиксируем явно и не считаем пройденными.
