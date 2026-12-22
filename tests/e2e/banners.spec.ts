import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const api = "http://127.0.0.1:54321";
const suffix = randomUUID().slice(0, 8);
const password = "Local-Banner-12345!";
const adminEmail = `banner-admin-${suffix}@mesto.test`;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const support = `Поддержать Mesto ${suffix}`;
const supportHe = `תמיכה ב־Mesto ${suffix}`;
let service: SupabaseClient<Database>;
let adminId = "";

const rail = (page: Page) => page.locator("aside[data-banner]");
const post = (page: Page) => page.locator("article[data-banner]");
const fits = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  )
    throw new Error("Banner tests only accept local Supabase");
  service = createClient<Database>(
    api,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  const created = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email: adminEmail,
    password,
    email_confirm: true,
  });
  if (!created.data.user) throw new Error("Unable to create banner fixture");
  adminId = created.data.user.id;
  if (
    (
      await service
        .from("account_roles")
        .insert({ user_id: adminId, role: "admin" })
    ).error
  )
    throw new Error("Unable to assign fixture role");
});

test.afterAll(async () => {
  if (!service) return;
  await service.from("site_banners").delete().like("title_ru", `%${suffix}`);
  if (adminId) await service.auth.admin.deleteUser(adminId);
});

async function login(page: Page) {
  await page.goto("/ru/login");
  await page.locator("#email").fill(adminEmail);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("the banner section is closed to visitors", async ({ page }) => {
  await page.goto("/ru/admin/banners");
  await expect(page).toHaveURL(/\/ru\/login/);
});

test("an admin writes a banner; a mistake keeps the text", async ({ page }) => {
  await login(page);
  await page.goto("/ru/admin/banners");
  await page.getByRole("link", { name: "Новый баннер" }).click();
  await page.locator('[name="title_ru"]').fill(support);
  await page.locator('[name="title_he"]').fill(supportHe);
  await page
    .locator('[name="body_ru"]')
    .fill("Сайт бесплатный для мастеров и клиентов");
  await page.locator('[name="body_he"]').fill("האתר חינם לבעלי מקצוע וללקוחות");
  await page.locator('[name="button_ru"]').fill("Поддержать");
  await page.locator('[name="button_he"]').fill("לתמיכה");
  await page.locator('[name="icon"]').selectOption("heart");
  await page.locator('[name="url"]').fill("javascript:alert(1)");
  await page.locator('[name="show_feed"]').uncheck();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "Проверьте ссылку",
  );
  await expect(page.locator('[name="title_ru"]')).toHaveValue(support);
  await expect(page.locator('[name="icon"]')).toHaveValue("heart");
  await expect(page.locator('[name="show_feed"]')).not.toBeChecked();
  await expect(page.locator('[name="show_sides"]')).toBeChecked();

  await page.locator('[name="show_feed"]').check();
  await page.locator('[name="url"]').fill("http://127.0.0.1:3000/ru/about");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page).toHaveURL(/\/ru\/admin\/banners\?saved=1$/);
  await expect(page.getByText("Баннер сохранён")).toBeVisible();
  const row = page.locator("[data-admin-banner]", { hasText: support });
  await expect(row).toHaveAttribute("data-state", "live");
  await expect(row).toContainText("По краям: показывается");
  await expect(row).toContainText("В ленте: показывается");
});

for (const [width, visible] of [
  [1920, true],
  [1536, true],
  [1440, false],
] as const)
  test(`beside the page at ${width}px: ${visible}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [locale, title] of [
      ["ru", support],
      ["he", supportHe],
    ] as const) {
      await page.goto(`/${locale}`);
      const card = rail(page).filter({ hasText: title });
      await expect(card).toHaveCount(1);
      await expect(card).toBeVisible({ visible });
      expect(await fits(page)).toBe(true);
      if (!visible) continue;
      const box = (await card.boundingBox())!;
      const main = (await page.locator("main").first().boundingBox())!;
      const screen = await page.evaluate(
        () => document.documentElement.clientWidth,
      );
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(screen);
      expect(box.x >= main.x + main.width || box.x + box.width <= main.x).toBe(
        true,
      );
    }
  });

test("side cards leave with the page change and stay out of quiet pages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  for (const path of [
    "masters",
    "login",
    "register",
    "questions/ask",
    "terms",
  ]) {
    await page.goto(`/ru/${path}`);
    await expect(rail(page)).toHaveCount(0);
  }
  await page.goto("/ru");
  await expect(rail(page)).toBeVisible();
  await rail(page).getByRole("link", { name: "Поддержать" }).click();
  await expect(page).toHaveURL(/\/ru\/about$/);
  await expect(rail(page)).toBeVisible();
  await page.goto("/ru/feed");
  await expect(post(page)).toContainText("Команда Mesto");
  await expect(rail(page)).toHaveCount(0);
  await page.goto("/ru/feed?kind=offer");
  await expect(post(page)).toHaveCount(0);
});

test("on a phone the banner is a post in the feed; closing is remembered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/he");
  await expect(rail(page)).toBeHidden();
  await page.goto("/he/feed");
  await expect(post(page)).toContainText(supportHe);
  await expect(
    post(page).getByRole("link", { name: "לתמיכה" }),
  ).toHaveAttribute("href", "/he/about");
  expect(await fits(page)).toBe(true);
  await post(page).getByRole("button", { name: "סגירה" }).click();
  await expect(post(page)).toHaveCount(0);
  // The server leaves it out too, so nothing flashes on the next visit.
  await page.reload();
  await expect(post(page)).toHaveCount(0);
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/ru");
  await expect(rail(page)).toHaveCount(0);
});

test("a GIF in a banner moves by the page and in the feed", async ({
  page,
  browser,
}) => {
  const frames = await Promise.all(
    ["#2d6a4f", "#c8693f", "#365b8c"].map((background) =>
      sharp({ create: { width: 480, height: 480, channels: 3, background } })
        .png()
        .toBuffer(),
    ),
  );
  const gif = await sharp(frames, { join: { animated: true } })
    .gif({ delay: [300, 300, 300], loop: 0 })
    .toBuffer();
  await login(page);
  await page.goto("/ru/admin/banners");
  await page.getByRole("link", { name: support }).click();
  const field = page.locator('[data-image="image_ru"]');
  await field.setInputFiles({
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a picture"),
  });
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Этот файл не подходит",
  );
  await field.setInputFiles({
    name: "banner.gif",
    mimeType: "image/gif",
    buffer: gif,
  });
  await expect(page.locator('[name="image_ru"]')).toHaveValue(/-a$/, {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page).toHaveURL(/\/ru\/admin\/banners\?saved=1$/);
  await expect(page.getByText("Баннер сохранён")).toBeVisible();

  const loaded = (target: Page, selector: string) =>
    expect
      .poll(() =>
        target.locator(selector).evaluate((node) => {
          const image = node as HTMLImageElement;
          return [image.naturalWidth, image.naturalHeight, image.currentSrc];
        }),
      )
      .toEqual([
        600,
        500,
        expect.stringMatching(/banner-images\/[0-9a-f-]+-a/),
      ]);
  await page.setViewportSize({ width: 1536, height: 900 });
  await page.goto("/ru");
  await loaded(page, "aside[data-banner] img");
  expect(await fits(page)).toBe(true);
  // Hebrew has no picture of its own and uses the Russian one.
  const phone = await browser.newContext({
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const calm = await phone.newPage();
  await calm.goto("/he");
  await calm.goto("/he/feed");
  await loaded(calm, "article[data-banner] img");
  expect(
    await calm
      .locator("article[data-banner] img")
      .evaluate((node) => (node as HTMLImageElement).currentSrc),
  ).toContain("-still.webp");
  expect(await fits(calm)).toBe(true);
  await phone.close();
});

test("only administrators upload banner pictures", async ({ request }) => {
  const upload = (origin: string) =>
    request.post("/api/banner-images", {
      headers: { origin },
      multipart: {
        file: {
          name: "a.png",
          mimeType: "image/png",
          buffer: Buffer.from("x"),
        },
      },
    });
  expect((await upload("https://other.test")).status()).toBe(403);
  expect((await upload("http://127.0.0.1:3000")).status()).toBe(401);
});

test("views are counted and switching off works at once", async ({ page }) => {
  await login(page);
  await page.goto("/ru/admin/banners");
  const row = page.locator("[data-admin-banner]", { hasText: support });
  await expect(row).not.toContainText("Показы: 0");
  await expect(row).toContainText("Нажатия: 1");
  await expect(row).toContainText("Закрыли: 1");
  await row.getByRole("button", { name: "Выключить" }).click();
  await expect(row).toHaveAttribute("data-state", "off");
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/ru");
  await expect(rail(page)).toHaveCount(0);
  await page.goto("/ru/feed");
  await expect(post(page)).toHaveCount(0);
  await page.goto("/ru/admin/banners");
  page.on("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: "Удалить" }).click();
  await expect(row).toHaveCount(0);
});
