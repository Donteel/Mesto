# Mesto для Android

Приложение на React Native (Expo) со своими экранами. Данные берёт прямо из Supabase под теми же правилами доступа, что и сайт. Тексты, проверки полей и цвета общие с сайтом: `@/…` указывает на `../src/…`. Общие файлы не должны тянуть `next/*`, `server-only` и веб-компоненты.

При запуске приложение спрашивает у сайта `/api/app/config`: адрес и публичный ключ Supabase, включена ли лента, вход через Google и версию правил.

Фото, товары и удаление аккаунта идут через адреса сайта `/api/…` (`src/api.ts`), остальное пишется в Supabase теми же функциями, что и на сайте. Настройки аккаунта лежат в `app/settings`, страница мастера в `app/page`.

Возврат жестом: на Android страницы двигает JS-стек (`src/stack.tsx`), на iPhone встроенный (`src/stack.ios.tsx`). Ленты, которые листаются вбок, должны быть `SideScroll`, иначе они спорят с жестом.

## Команды

```bash
npm install
npm run typecheck
npm run prebuild          # создаёт android/, в git не попадает
npm run android           # запуск на телефоне или эмуляторе
```

`EXPO_PUBLIC_SITE_URL=http://127.0.0.1:3000` собирает приложение для локального сайта. Без него используется https://mesto.co.il.

## Файл для установки

```bash
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a \
  -Pandroid.injected.signing.store.file=… -Pandroid.injected.signing.store.password=… \
  -Pandroid.injected.signing.key.alias=mesto -Pandroid.injected.signing.key.password=…
```

Для Google Play вместо `assembleRelease` нужен `bundleRelease`. Перед каждым выпуском увеличьте `version` и `versionCode` в `app.config.ts`.

Ключ подписи в репозитории не хранится. Обновления принимаются только с тем же ключом, поэтому потерять его нельзя. Его отпечаток записан в `public/.well-known/assetlinks.json`: по нему Android открывает ссылки на страницы мастеров сразу в приложении.

## Вход через Google

В Google Cloud нужен клиент OAuth типа Android: пакет `il.co.mesto.app` и SHA-1 ключа подписи. После публикации в Google Play добавьте ещё один клиент с SHA-1 ключа, которым подписывает сам Play.

## Проверка

`.github/workflows/mobile.yml` собирает приложение и проходит путь клиента (`e2e/client.yaml`) и мастера (`e2e/master.yaml`) на эмуляторе с локальными сайтом и базой.
