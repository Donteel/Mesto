# Этап 4: SEO и Google

Проверены существующие публичные страницы. Главная и каталог используют один маршрут; новых SEO-страниц нет. Изменения локальные, без миграций и production-записей.

## Изменения

- Добавлены Open Graph/Twitter главной и новостей; canonical и взаимные ru/he/x-default, включая пагинацию новостей. Корректные уникальные метаданные профилей сохранены.
- В sitemap добавлены языковые соответствия для главной и новостей. Источники по-прежнему только published_profiles и published_news; ошибки провайдера не превращаются в пустой успешный sitemap.
- Страницы входа и приватные маршруты доступны обходу для чтения noindex; сами приватные данные по-прежнему требуют авторизации. Добавлен X-Robots-Tag для служебных/приватных URL и редиректов. Публичные изображения разрешены robots.txt.
- Добавлены WebSite/CollectionPage и WebPage с Service. Модель не отличает человека от компании, поэтому Person/LocalBusiness, адреса и рейтинги не выдумываются. JSON-LD экранирует пользовательский текст и не содержит приватных данных.
- Использована существующая PNG-иконка в rel=icon.
- Баннер установки остаётся на прежнем месте и с прежним поведением; его место определяется до первого отображения страницы, а не после гидрации. Закрытие, standalone, desktop, заблокированное хранилище и Android prompt сохранены.

## Проверки

- 134 unit-теста; production-сборка, TypeScript, ESLint, Prettier и git diff --check.
- 8 существующих browser-тестов баннера на production-сборке (временная конфигурация вне репозитория).
- 10 публичных страниц/вариантов RU/HE: canonical, hreflang, Open Graph, description, JSON-LD. Проверены noindex приватных страниц и редиректов, фильтры, robots и sitemap, 404 отсутствующего профиля.
- HTTP-проверки Googlebot/Facebook: содержание каталога и профиля находится в серверном HTML, не только в клиентском JSON.
- Проверен bootstrap production-кода при заблокированных внешних JS-бандлах: баннер занимает место ещё до гидрации.

## Производительность и ограничения

На действующем публичном профиле при эмуляции iPhone и CPU ×4 обнаружен CLS 0,204: MAIN сдвигался с y=73 до y=239 из-за баннера. После исправления три запуска локальной production-сборки с CPU ×4 дали CLS 0. Для проверки использован отдельный HTTP-провайдер с тестовыми данными в памяти; это не замер скорости настоящей БД. LCP локального стенда нельзя напрямую сравнивать с production.

Индексация Google, полевые INP/CWV и фактическая карточка сообщения WhatsApp не подтверждены: для этого нужны deployment и данные Search Console/CrUX. Нельзя гарантировать позиции или расширенные результаты поиска. Пользовательские данные, схемы БД и система аналитики не менялись.

## Файлы

- next.config.ts
- src/app/[locale]/layout.tsx
- src/app/[locale]/news/[id]/page.tsx
- src/app/[locale]/news/page.tsx
- src/app/[locale]/p/[slug]/page.tsx
- src/app/[locale]/page.tsx
- src/app/robots.ts
- src/app/sitemap.ts
- src/components/install/install-banner.module.css
- src/components/install/install-banner.tsx
- src/components/install/policy.ts
- src/components/install/store.ts
- src/components/layout/theme-script.tsx
- src/components/seo/json-ld.tsx
- src/features/seo/metadata.ts
- src/features/seo/structured-data.ts
- tests/unit/install-bootstrap.test.ts
- tests/unit/seo-routes.test.ts
- tests/unit/seo.test.ts
- docs/seo-stage4.md

## Источники решений

- [Google: noindex и доступность обхода](https://developers.google.com/search/docs/crawling-indexing/block-indexing)
- [Google/web.dev: предотвращение CLS](https://web.dev/articles/optimize-cls/)
- [Schema.org WebPage](https://schema.org/WebPage), [Service](https://schema.org/Service)
- Локальная документация установленного Next.js: generateMetadata, htmlLimitedBots, headers.

## AI assistants and crawlers (2026-12-28)

- `src/features/seo/crawlers.ts` names the robots. `robots.txt` has three groups
  with the same rules: everyone, search/answer robots, training robots. To refuse
  training only, change the third group to `disallow: "/"`.
- Most AI robots run no JavaScript. A streamed (`Suspense`) section arrives in a
  hidden block after the page, so on the home page `Streamed` waits for it when
  the reader is a robot. The content is the same for everyone. Use `Streamed`
  instead of `Suspense` for new page content that matters for search.
- The layout already has the page's `<main>`; pages must not add another one.
- JSON-LD holds only what the page shows: no ratings, no address.
- Check after a deploy (GET only): `node scripts/seo-audit.mjs`.
