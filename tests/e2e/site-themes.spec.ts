import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const api = "http://127.0.0.1:54321";
const password = "Local-Theme-12345!";
const adminEmail = `theme-admin-${randomUUID().slice(0, 8)}@mesto.test`;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
let service: SupabaseClient<Database>;
let adminId = "";

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  )
    throw new Error("Theme tests only accept local Supabase");
  service = createClient<Database>(
    api,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  await service.from("site_themes").delete().eq("theme", "winter");
  const created = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email: adminEmail,
    password,
    email_confirm: true,
  });
  if (!created.data.user) throw new Error("Unable to create theme fixture");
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
  await service.from("site_themes").delete().eq("theme", "winter");
  if (adminId) await service.auth.admin.deleteUser(adminId);
});

async function login(page: Page) {
  await page.goto("/ru/login");
  await page.locator("#email").fill(adminEmail);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}
const card = (page: Page) => page.locator('[data-site-theme="winter"]');
const snow = (page: Page) => page.locator("body > canvas[data-snow]");
/** What a visitor sees: colors, the drawing of the mark, theme attributes. */
const look = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement;
    const mark = document.querySelector('header a[aria-label="Mesto"] span')!;
    const { eventColors, eventLogo, eventDecor } = root.dataset;
    return {
      background: getComputedStyle(root).getPropertyValue("--background"),
      mask: getComputedStyle(mark).maskImage,
      logo: getComputedStyle(mark, "::before").backgroundImage,
      attributes: [eventColors, eventLogo, eventDecor],
    };
  });
const fits = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
const errors = (page: Page) => {
  const list: string[] = [];
  page.on("pageerror", (error) => list.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") list.push(message.text());
  });
  return list;
};
let usual: Awaited<ReturnType<typeof look>>;

test("without a theme the site has none of it", async ({ page, request }) => {
  await page.goto("/ru");
  usual = await look(page);
  expect(usual.background).toBe("#f3f8fc");
  expect(usual.mask).toContain("mesto-mark.svg");
  expect(usual.logo).toBe("none");
  const html = await (await request.get("/ru")).text();
  expect(html).not.toContain("event-logo");
  expect(html).not.toContain("eventColors");
  await page.goto("/ru/admin/themes");
  await expect(page).toHaveURL(/\/ru\/login/);
});

test("the preview changes nothing on the site; a mistake keeps the choice", async ({
  page,
}) => {
  await login(page);
  await page.goto("/ru/admin");
  await page
    .locator("main")
    .getByRole("link", { name: "Темы и события" })
    .first()
    .click();
  await expect(card(page)).toHaveAttribute("data-state", "inactive");
  await expect(page.locator("[data-current-theme]")).toContainText(
    "Обычное оформление",
  );
  await card(page).getByRole("link", { name: "Настроить" }).click();
  const preview = page.locator("[data-theme-preview]");
  await expect(preview.locator("canvas")).toHaveCount(1);
  const background = () =>
    preview.evaluate((node) =>
      getComputedStyle(node).getPropertyValue("--background"),
    );
  expect(await background()).toBe("#e9f0f7");
  await page.getByRole("button", { name: "Тёмный" }).click();
  expect(await background()).toBe("#0f1a2b");
  await page.getByLabel("Расцветка сайта").uncheck();
  expect(await background()).toBe("#161f29");
  await page.getByLabel("Праздничный логотип").uncheck();
  await expect(preview).not.toHaveAttribute("data-event-logo");
  await page.getByRole("button", { name: "Телефон" }).click();
  await expect(preview.locator("canvas")).toHaveCount(1);
  await page.getByLabel("Снег на телефонах").uncheck();
  await expect(preview.locator("canvas")).toHaveCount(0);

  await page.getByLabel("По датам").check();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "укажите начало и конец",
  );
  await expect(page.getByLabel("По датам")).toBeChecked();
  await expect(page.getByLabel("Расцветка сайта")).not.toBeChecked();
  expect((await look(page)).background).toBe(usual.background);
  await page.goto("/ru");
  expect(await look(page)).toEqual(usual);
});

test("switched on by hand: colors, logo and snow for visitors", async ({
  page,
  browser,
}) => {
  await login(page);
  await page.goto("/ru/admin/themes");
  await card(page).getByRole("button", { name: "Включить" }).click();
  await expect(card(page)).toHaveAttribute("data-state", "active");
  await expect(page.locator("[data-current-theme]")).toContainText("Зима");
  // The admin panel itself keeps the usual look.
  expect(await look(page)).toEqual(usual);
  await expect(snow(page)).toHaveCount(0);

  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3000",
  });
  const visitor = await context.newPage();
  const problems = errors(visitor);
  for (const path of [
    "/ru",
    "/he/services",
    "/ru/news",
    "/he/questions",
    "/ru/login",
    "/he/register",
  ]) {
    await visitor.goto(path);
    const now = await look(visitor);
    expect(now.background, path).toBe("#e9f0f7");
    expect(now.mask, path).toBe("none");
    expect(now.logo, path).toContain("/events/winter/logo.webp");
    expect(now.attributes, path).toEqual(["winter", "winter", "winter"]);
    await expect(snow(visitor)).toHaveCount(1);
    await expect(snow(visitor)).toHaveCSS("pointer-events", "none");
    expect(await fits(visitor), path).toBe(true);
  }
  // A page change inside the site keeps it; dark mode has its own drawing.
  await visitor.goto("/ru");
  await visitor.evaluate(() => localStorage.setItem("mesto-theme", "dark"));
  await visitor.reload();
  expect((await look(visitor)).background).toBe("#0f1a2b");
  expect((await look(visitor)).logo).toContain("logo-dark.webp");
  await visitor.locator('footer a[href="/ru/about"]').click();
  await expect(visitor).toHaveURL(/\/ru\/about$/);
  expect((await look(visitor)).background).toBe("#0f1a2b");
  // A palette the visitor picked stays theirs.
  await visitor.evaluate(() => localStorage.setItem("mesto-palette", "tea"));
  await visitor.reload();
  expect((await look(visitor)).background).toBe("#18211c");
  expect(problems).toEqual([]);
  await context.close();

  // On phones the install card starts below the 20px garland.
  const phone = await browser.newContext({
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
  });
  const small = await phone.newPage();
  await small.goto("/ru");
  const header = await small.locator(".site-header").boundingBox();
  const install = await small.locator("[data-install-banner]").boundingBox();
  expect(install!.y - header!.y - header!.height).toBeGreaterThan(20);
  await phone.close();
});

test("the snow moves, lets clicks through and stays under the menu", async ({
  page,
}) => {
  await page.goto("/ru");
  await expect(snow(page)).toHaveCount(1);
  const picture = () =>
    snow(page).evaluate((node) => (node as HTMLCanvasElement).toDataURL());
  const before = await picture();
  await expect.poll(picture).not.toBe(before);
  await page.getByRole("button", { name: "Меню", exact: true }).click();
  const menu = page.getByRole("dialog");
  await expect(menu).toBeVisible();
  const layers = await menu.evaluate((node) => {
    const canvas = document.querySelector("body > canvas[data-snow]")!;
    return [
      Number(getComputedStyle(canvas).zIndex),
      Number(getComputedStyle(node.parentElement!).zIndex),
    ];
  });
  expect(layers[0]).toBeLessThan(layers[1]);
  await menu.getByRole("link", { name: "Все услуги" }).click();
  await expect(page).toHaveURL(/\/ru\/services$/);
  // The canvas follows the window.
  await page.setViewportSize({ width: 700, height: 600 });
  await expect
    .poll(() =>
      snow(page).evaluate((node) => [
        node.clientWidth,
        (node as HTMLCanvasElement).width,
      ]),
    )
    .toEqual([700, 700]);
  expect(await fits(page)).toBe(true);
});

test("a visitor removes the festive look in the settings", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const problems = errors(page);
  await page.goto("/ru");
  await page.getByRole("button", { name: "Меню", exact: true }).click();
  const menu = page.getByRole("dialog");
  const settings = menu.getByRole("link", { name: "Настройки", exact: true });
  await expect(settings).toBeVisible();
  await expect(menu.getByText("Убрать праздничное оформление")).toHaveCount(0);
  await settings.click();
  const row = page.getByRole("button", {
    name: "Убрать праздничное оформление",
  });
  await expect(snow(page)).toHaveCount(1);
  await row.click();
  await expect(row).toHaveCount(0);
  await expect(snow(page)).toHaveCount(0);
  expect(await look(page)).toEqual(usual);
  await page.reload();
  expect(await look(page)).toEqual(usual);
  await expect(
    page
      .getByRole("main")
      .getByRole("button", { name: "Включить тёмную тему" }),
  ).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.goto("/he/services");
  expect(await look(page)).toEqual(usual);
  await expect(snow(page)).toHaveCount(0);
  expect(problems).toEqual([]);
  await context.close();
});

test("no snow for those who asked for less motion", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3000",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("/ru");
  expect((await look(page)).background).toBe("#e9f0f7");
  await page.waitForTimeout(1500);
  await expect(snow(page)).toHaveCount(0);
  await context.close();
});

test("parts are switched separately and survive a reload", async ({ page }) => {
  await login(page);
  await page.goto("/ru/admin/themes/winter");
  await page.getByLabel("Падающий снег").uncheck();
  await page.getByLabel("Расцветка сайта").uncheck();
  await page.getByLabel("Скорость").fill("77");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page).toHaveURL(/\/ru\/admin\/themes\?saved=1$/);
  await expect(page.getByText("Тема сохранена")).toBeVisible();
  await page.goto("/ru/admin/themes/winter");
  await expect(page.getByLabel("Падающий снег")).not.toBeChecked();
  await expect(page.getByLabel("Скорость")).toHaveValue("77");
  await page.goto("/ru");
  const now = await look(page);
  expect(now.background).toBe(usual.background);
  expect(now.logo).toContain("logo.webp");
  await page.waitForTimeout(1500);
  await expect(snow(page)).toHaveCount(0);
});

test("dates start and end the theme; off brings the usual look back", async ({
  page,
}) => {
  await login(page);
  const day = (shift: number) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(
      Date.now() + shift * 86_400_000,
    );
  const plan = async (from: number, to: number) => {
    await page.goto("/ru/admin/themes/winter");
    await page.getByLabel("По датам").check();
    await page.locator('[name="starts_on"]').fill(day(from));
    await page.locator('[name="ends_on"]').fill(day(to));
    await page.getByRole("button", { name: "Сохранить" }).click();
    await expect(page).toHaveURL(/\?saved=1$/);
  };
  await plan(2, 9);
  await expect(card(page)).toHaveAttribute("data-state", "scheduled");
  await page.goto("/ru");
  expect(await look(page)).toEqual(usual);
  await plan(-1, 1);
  await expect(card(page)).toHaveAttribute("data-state", "active");
  await page.goto("/ru");
  expect((await look(page)).logo).toContain("logo.webp");
  await page.goto("/ru/admin/themes");
  await card(page).getByRole("button", { name: "Выключить" }).click();
  await expect(card(page)).toHaveAttribute("data-state", "inactive");
  await page.goto("/ru");
  expect(await look(page)).toEqual(usual);
});
