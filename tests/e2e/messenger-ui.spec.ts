import { test, expect } from "@playwright/test";
import type { Server } from "node:http";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fixture,
  fixtureCookie,
  startMessengerFixture,
  threadId,
  secondId,
  avatarId,
} from "../fixtures/messenger-server";
import { chatMessages } from "../../src/features/messages/messages";
import {
  openHeaderMenu,
  openSettingsPage,
  returnFromSettings,
} from "./header-helpers";

let server: Server;
const evidence = join(tmpdir(), "mesto-messenger-qa");
test.beforeAll(async () => {
  server = await startMessengerFixture();
  await mkdir(evidence, { recursive: true });
});
test.afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
});
test.beforeEach(async ({ context }) => {
  fixture.reset();
  await context.addCookies([
    fixtureCookie(),
    { name: "mesto-city", value: "tel-aviv", url: "http://127.0.0.1:3105" },
  ]);
});

test("settings hide language, theme and palettes behind a dedicated section", async ({
  page,
}) => {
  await page.goto("/ru?view=catalog&city=il-7700&q=repair");
  await openHeaderMenu(page);
  const menu = page.getByRole("dialog", { name: "Меню", exact: true });
  await expect(
    menu.getByRole("link", { name: "Настройки", exact: true }),
  ).toBeVisible();
  await expect(menu.getByRole("button", { name: /тему|Графит/ })).toHaveCount(
    0,
  );
  await expect(
    menu.getByRole("link", { name: "עברית", exact: true }),
  ).toHaveCount(0);
  await openSettingsPage(page);
  await page.getByRole("button", { name: "Графит", exact: true }).click();
  await page
    .getByRole("main")
    .getByRole("button", { name: "Включить тёмную тему", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-palette",
    "graphite",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await returnFromSettings(page);
  await expect(page).toHaveURL(/\/he\?view=catalog&city=il-7700&q=repair$/);
});

test("peer avatars appear in the list and chat header with initials on image failure", async ({
  page,
}) => {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP1sAAAAASUVORK5CYII=",
    "base64",
  );
  await page.route(`**/api/public-images/${avatarId}`, (route) =>
    route.fulfill({ contentType: "image/png", body: png }),
  );
  await page.goto(`/ru/messages/${threadId}`);
  const avatar = page.locator("header [data-chat-avatar] img");
  await expect(avatar).toHaveAttribute(
    "src",
    new RegExp(`/api/public-images/${avatarId}$`),
  );
  await expect
    .poll(() =>
      avatar.evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(
    page.locator(
      `aside [data-chat-avatar] img[src$="/api/public-images/${avatarId}"]`,
    ),
  ).toBeVisible();
  await page.unroute(`**/api/public-images/${avatarId}`);
  await page.route(`**/api/public-images/${avatarId}`, (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.reload();
  await expect(page.locator("header [data-chat-avatar]")).toHaveText("АЛ");
  await expect(page.locator("header [data-chat-avatar] img")).toHaveCount(0);
});

test("attached products open read-only dialogs and release chat controls after closing on desktop/mobile and RTL", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  fixture.messages[0].product = {
    id: "b7000000-0000-4000-8000-000000000001",
    asset_id: "b7000000-0000-4000-8000-000000000002",
    profile_slug: "anna-fixture",
    name: "Ваза из переписки",
    description: "Описание сохранённого товара",
    price_agorot: 18000,
  };
  await page.route("**/api/product-images/**", (route) =>
    route.fulfill({ status: 404 }),
  );
  for (const width of [1440, 390])
    for (const locale of ["ru", "he"] as const) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/${locale}/messages/${threadId}`);
      const input = page.getByRole("textbox", {
        name: chatMessages[locale].text,
        exact: true,
      });
      await input.fill("Сохранённый черновик");
      const trigger = page
        .getByRole("log")
        .locator("[data-product-attachment]")
        .first();
      await trigger.click();
      const modal = page.getByRole("dialog", {
        name: "Ваза из переписки",
        exact: true,
      });
      await expect(modal).toBeVisible();
      await expect(modal).toContainText("Описание сохранённого товара");
      await expect(modal).toContainText("180");
      await expect(modal.getByRole("button")).toHaveCount(1);
      await expect(modal.getByRole("link")).toHaveCount(0);
      await expect(page).toHaveURL(
        new RegExp(`/${locale}/messages/${threadId}$`),
      );
      if (
        (width === 1440 && locale === "ru") ||
        (width === 390 && locale === "he")
      )
        await page.screenshot({
          path: test
            .info()
            .outputPath(`attached-product-${width}-${locale}.png`),
          fullPage: false,
        });
      await modal.getByRole("button").click();
      await expect(modal).toHaveCount(0);
      await expect(input).toHaveValue("Сохранённый черновик");
      await trigger.click();
      await expect(modal).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(modal).toHaveCount(0);
      await expect(trigger).toBeFocused();
      await input.fill(`После закрытия ${width} ${locale}`);
      await page
        .getByRole("button", { name: chatMessages[locale].send, exact: true })
        .click();
      await expect(page.getByRole("log")).toContainText(
        `После закрытия ${width} ${locale}`,
      );
    }
  expect(errors).toEqual([]);
});

test("legacy attachment reads a public description without changing its saved name or price", async ({
  page,
}) => {
  fixture.messages[0].product = {
    id: "b7000000-0000-4000-8000-000000000001",
    asset_id: "b7000000-0000-4000-8000-000000000002",
    profile_slug: "anna-fixture",
    name: "Сохранённая ваза",
    price_agorot: 12345,
  };
  await page.goto(`/ru/messages/${threadId}`);
  await page.getByRole("log").locator("[data-product-attachment]").click();
  const modal = page.getByRole("dialog", {
    name: "Сохранённая ваза",
    exact: true,
  });
  await expect(modal).toContainText("Керамическая ваза ручной работы");
  await expect(modal).toContainText("123,45");
});

test("desktop shows both panels, filters chats and preserves drafts between conversations", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/ru/messages");
  await expect(
    page.getByRole("heading", { name: "Выберите диалог" }),
  ).toBeVisible();
  const sidebar = page.getByRole("complementary", { name: "Диалоги" });
  await expect(
    sidebar.getByRole("heading", { name: "Анна Леви" }),
  ).toBeVisible();
  await page.getByLabel("Поиск по чатам").fill("ДАВИД");
  await expect(sidebar.getByRole("heading", { name: "Анна Леви" })).toHaveCount(
    0,
  );
  await expect(
    sidebar.getByRole("heading", { name: "Давид Коэн" }),
  ).toBeVisible();
  await page.getByLabel("Поиск по чатам").fill("");
  await sidebar.getByRole("link").filter({ hasText: "Анна Леви" }).click();
  await expect(page.getByRole("log")).toContainText("Договорились");
  await expect(
    sidebar.getByRole("link").filter({ hasText: "Анна Леви" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByLabel("Прочитано", { exact: true }).first(),
  ).toBeVisible();
  const input = page.getByRole("textbox", { name: "Сообщение", exact: true });
  await input.fill("Черновик для Анны");
  await sidebar.getByRole("link").filter({ hasText: "Давид Коэн" }).click();
  await expect(page).toHaveURL(new RegExp(secondId));
  await expect(input).toHaveValue("");
  await input.fill("Отдельный черновик");
  await sidebar.getByRole("link").filter({ hasText: "Анна Леви" }).click();
  await expect(input).toHaveValue("Черновик для Анны");
  await page.reload();
  await expect(input).toHaveValue("Черновик для Анны");
  await input.fill("");
  await page.screenshot({
    path: join(evidence, "desktop.png"),
    fullPage: false,
  });
  expect(errors).toEqual([]);
});

test("Enter sends, Shift+Enter inserts a line and a failed send keeps its draft and nonce", async ({
  page,
}) => {
  await page.goto(`/ru/messages/${threadId}`);
  await expect(page.getByRole("log")).toContainText("Договорились");
  const input = page.getByRole("textbox", { name: "Сообщение", exact: true });
  await input.fill("Первая строка");
  await input.press("Shift+Enter");
  await input.pressSequentially("Вторая строка");
  await expect(input).toHaveValue("Первая строка\nВторая строка");
  fixture.failSend = true;
  await input.press("Enter");
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Не удалось обновить переписку" }),
  ).toBeVisible();
  await expect(input).toHaveValue("Первая строка\nВторая строка");
  await input.press("Enter");
  await expect(input).toHaveValue("");
  await expect(page.getByRole("log")).toContainText("Вторая строка");
  expect(fixture.requests).toHaveLength(2);
  expect(fixture.requests[0].request_nonce).toBe(
    fixture.requests[1].request_nonce,
  );
  await page.reload();
  await expect(input).toHaveValue("");
});

test("mobile conversation fits 320px, RTL and dark theme; menu blocks and unblocks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/he/messages/${threadId}`);
  await expect(page.getByRole("log")).toContainText("Договорились");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(page.getByRole("contentinfo")).toBeHidden();
  await expect(page.getByRole("complementary", { name: "שיחות" })).toBeHidden();
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  const input = page.getByRole("textbox", { name: "הודעה", exact: true });
  await input.fill("שלום! תודה, נתראה מחר.");
  await page.screenshot({
    path: join(evidence, "mobile-rtl-dark.png"),
    fullPage: false,
  });
  await page.getByLabel("פעולות בשיחה", { exact: true }).click();
  await page.getByRole("button", { name: "חסימת המשתתף", exact: true }).click();
  await expect(input).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("חסמתם");
  await page.getByLabel("פעולות בשיחה", { exact: true }).click();
  await page
    .getByRole("button", { name: "ביטול חסימת המשתתף", exact: true })
    .click();
  await expect(input).toHaveValue("שלום! תודה, נתראה מחר.");
  await page.setViewportSize({ width: 320, height: 640 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const send = await page
    .getByRole("button", { name: "שליחה", exact: true })
    .boundingBox();
  expect(send!.y + send!.height).toBeLessThanOrEqual(640);
  await page.getByRole("link", { name: "כל ההודעות", exact: true }).click();
  await expect(page.getByLabel("חיפוש בשיחות", { exact: true })).toBeVisible();
  await page.screenshot({
    path: join(evidence, "mobile-inbox.png"),
    fullPage: false,
  });
});

test("older history preserves scroll position and first contact uses the messenger composer", async ({
  page,
}) => {
  fixture.older = true;
  await page.goto(`/ru/messages/${threadId}`);
  const log = page.getByRole("log");
  await expect(log).toContainText("Сообщение 45");
  await log.evaluate((element) => {
    element.scrollTop = 0;
  });
  await page
    .getByRole("button", { name: "Более ранние сообщения", exact: true })
    .click();
  await expect(log).toContainText("Предыдущее сообщение");
  expect(await log.evaluate((element) => element.scrollTop)).toBeGreaterThan(
    500,
  );
  await page.goto("/ru/messages/new?profile=anna-fixture");
  await page.getByLabel("Ваше имя для мастера", { exact: true }).fill("Михаил");
  await page.getByLabel("Сообщение", { exact: true }).fill("Здравствуйте!");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(threadId));
});

test("anonymous deep links retain their exact destination through login", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  const destination = `/ru/messages/${threadId}?product=b7000000-0000-4000-8000-000000000001`;
  await page.goto(destination);
  await expect(page).toHaveURL(/\/ru\/login\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe(destination);
});

test("an ambiguous send keeps its nonce across reload and does not duplicate the message", async ({
  page,
}) => {
  await page.goto(`/ru/messages/${threadId}`);
  const input = page.getByRole("textbox", { name: "Сообщение", exact: true });
  await input.fill("Ответ потерян после записи");
  fixture.failAfterCommit = true;
  await input.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "Не удалось обновить" }),
  ).toBeVisible();
  await page.reload();
  await expect(input).toHaveValue("Ответ потерян после записи");
  await input.press("Enter");
  await expect(input).toHaveValue("");
  expect(fixture.requests).toHaveLength(2);
  expect(fixture.requests[0].request_nonce).toBe(
    fixture.requests[1].request_nonce,
  );
  expect(
    fixture.messages.filter((row) => row.body === "Ответ потерян после записи"),
  ).toHaveLength(1);
});

test("a delayed attachment send cannot navigate back after switching to another conversation", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started!: () => void;
  const captured = new Promise<void>((resolve) => {
    started = resolve;
  });
  await page.goto(
    `/ru/messages/${threadId}?product=b7000000-0000-4000-8000-000000000001`,
  );
  await expect(page.getByRole("log")).toContainText("Договорились");
  await page.route(`**/api/messages/${threadId}`, async (route) => {
    if (
      route.request().method() !== "POST" ||
      route.request().postDataJSON().intent !== "send"
    )
      return route.continue();
    const response = await route.fetch();
    started();
    await gate;
    await route.fulfill({ response });
  });
  await page
    .getByRole("textbox", { name: "Сообщение", exact: true })
    .fill("Отправка из первого чата");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await captured;
  await page
    .getByRole("complementary", { name: "Диалоги" })
    .getByRole("link")
    .filter({ hasText: "Давид Коэн" })
    .click();
  await expect(page).toHaveURL(new RegExp(secondId));
  const finished = page.waitForResponse(
    (response) =>
      response.url().endsWith(threadId) &&
      response.request().postDataJSON()?.intent === "send",
  );
  release();
  await finished;
  await page.waitForTimeout(150);
  await expect(page).toHaveURL(new RegExp(secondId));
});

test("a stale poll cannot undo a successful block", async ({ page }) => {
  await page.goto(`/ru/messages/${threadId}`);
  await expect(page.getByRole("log")).toContainText("Договорились");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started!: () => void;
  const captured = new Promise<void>((resolve) => {
    started = resolve;
  });
  await page.route(`**/api/messages/${threadId}?after=*`, async (route) => {
    const response = await route.fetch();
    started();
    await gate;
    await route.fulfill({ response });
  });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await captured;
  await page.getByLabel("Действия с диалогом", { exact: true }).click();
  await page
    .getByRole("button", { name: "Заблокировать собеседника", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Сообщение", exact: true }),
  ).toHaveCount(0);
  const finished = page.waitForResponse((response) =>
    response.url().includes(`${threadId}?after=`),
  );
  release();
  await finished;
  await page.waitForTimeout(150);
  await expect(
    page.getByRole("textbox", { name: "Сообщение", exact: true }),
  ).toHaveCount(0);
});

test("older history waits for an in-flight poll instead of losing the click", async ({
  page,
}) => {
  fixture.older = true;
  await page.goto(`/ru/messages/${threadId}`);
  const log = page.getByRole("log");
  await expect(log).toContainText("Сообщение 45");
  await log.evaluate((element) => {
    element.scrollTop = 0;
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started!: () => void;
  const captured = new Promise<void>((resolve) => {
    started = resolve;
  });
  await page.route(`**/api/messages/${threadId}?after=*`, async (route) => {
    const response = await route.fetch();
    started();
    await gate;
    await route.fulfill({ response });
  });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await captured;
  await page
    .getByRole("button", { name: "Более ранние сообщения", exact: true })
    .click();
  release();
  await expect(log).toContainText("Предыдущее сообщение");
});

test("touch Enter inserts a line and the composer remains visible when the viewport shrinks", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    await context.addCookies([fixtureCookie()]);
    const page = await context.newPage();
    await page.goto(`/ru/messages/${threadId}`);
    await expect(page.getByRole("log")).toContainText("Договорились");
    const input = page.getByRole("textbox", { name: "Сообщение", exact: true });
    await input.fill("Здравствуйте!");
    await input.press("Enter");
    await expect(input).toHaveValue("Здравствуйте!\n");
    expect(fixture.requests).toHaveLength(0);
    await page.screenshot({
      path: join(evidence, "mobile-ru.png"),
      fullPage: false,
    });
    await page.setViewportSize({ width: 390, height: 420 });
    // The page lays itself out again a moment after the viewport changes.
    await expect
      .poll(async () => {
        const box = await page
          .getByRole("button", { name: "Отправить", exact: true })
          .boundingBox();
        return box!.y + box!.height;
      })
      .toBeLessThanOrEqual(420);
  } finally {
    await context.close();
  }
});

test("dialog settings replace site settings, save a background and wear the master's colors", async ({
  page,
}) => {
  await page.goto(`/ru/messages/${threadId}`);
  const room = page.locator("div[data-palette]").filter({
    has: page.getByRole("log"),
  });
  // The fixture master's page is lavender, so the conversation is too.
  await expect(room).toHaveAttribute("data-palette", "lavender");
  await page.getByLabel("Действия с диалогом", { exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Настройки", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Настройки диалога", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Настройки диалога",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Цвета диалога взяты со страницы мастера");
  await expect(dialog.getByRole("radio", { name: "Без фона" })).toBeChecked();
  await dialog.getByText("Точки", { exact: true }).click();
  const history = page.locator("[data-background]").filter({
    has: page.getByRole("log"),
  });
  await expect(history).toHaveAttribute("data-background", "dots");
  await expect.poll(() => fixture.background).toBe("dots");
  await page.screenshot({ path: join(evidence, "dialog-settings-ru.png") });
  // A failed save returns to the previous background and says so.
  fixture.failBackground = true;
  await dialog.getByText("Волны", { exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Не удалось сохранить фон",
  );
  await expect(history).toHaveAttribute("data-background", "dots");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(history).toHaveAttribute("data-background", "dots");
});
