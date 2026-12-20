import { switchSiteLanguage } from "./header-helpers";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

const prefix = "news-test-" + randomUUID().slice(0, 8);
const password = "Local-News-Tests-123!";
const emails = [prefix + "-admin@mesto.test", prefix + "-reader@mesto.test"];
const users: string[] = [];
const posts: string[] = [];
let service: SupabaseClient<Database>;

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")
  )
    throw new Error("News tests require local Supabase");
  service = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  for (const email of emails) {
    const result = await service.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email,
      password,
      email_confirm: true,
    });
    if (!result.data.user) throw new Error("Cannot create news test account");
    users.push(result.data.user.id);
  }
  const role = await service
    .from("account_roles")
    .insert({ user_id: users[0], role: "admin" });
  if (role.error) throw role.error;
});
test.afterAll(async () => {
  if (!service) return;
  if (posts.length) await service.from("news_posts").delete().in("id", posts);
  for (const id of users) await service.auth.admin.deleteUser(id);
});
async function login(page: Page, email: string) {
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

test("news lifecycle keeps administration and drafts invisible to readers", async ({
  page,
  browser,
}) => {
  await page.goto("/ru/news");
  await expect(
    page.getByRole("heading", { name: "Новости", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Опубликовать", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Создать новость", exact: true }),
  ).toHaveCount(0);
  await page.goto("/ru/admin/news");
  await expect(page).toHaveURL(/\/ru\/login\?next=%2Fru%2Fadmin%2Fnews$/);
  await login(page, emails[1]);
  for (const route of [
    "/ru/admin/news",
    "/ru/admin/news/new",
    "/ru/admin/news/" + randomUUID(),
  ]) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(404);
    await expect(page.locator('input[name="titleRu"]')).toHaveCount(0);
  }
  await page.goto("/ru/dashboard");
  await expect(
    page.getByRole("link", { name: "Управление новостями", exact: true }),
  ).toHaveCount(0);
  await page.context().clearCookies();
  await login(page, emails[0]);
  await page.goto("/ru/admin/news");
  await page
    .getByRole("link", { name: "Создать новость", exact: true })
    .click();
  const title = "Новость " + prefix;
  await page.getByLabel("Заголовок на русском", { exact: true }).fill(title);
  await page
    .getByLabel("Текст на русском", { exact: true })
    .fill(
      "Первая строка\n\nВторая строка <script>window.newsInjected=true</script>",
    );
  await page
    .getByRole("button", { name: "Сохранить черновик", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/news\/[0-9a-f-]{36}\?saved=1$/);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  posts.push(id);
  const reader = await browser.newContext();
  const publicPage = await reader.newPage();
  expect((await publicPage.goto("/ru/news/" + id))?.status()).toBe(404);
  await page.getByRole("button", { name: "Опубликовать", exact: true }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "заполните заголовок и текст на русском и иврите" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Заголовок на русском", { exact: true }),
  ).toHaveValue(title);
  await page.getByRole("tab", { name: "Иврит · עברית", exact: true }).click();
  await page
    .getByLabel("Заголовок на иврите", { exact: true })
    .fill("חדשות " + prefix);
  await page
    .getByLabel("Текст на иврите", { exact: true })
    .fill("טקסט בעברית\n\nפסקה נוספת");
  await page.getByRole("button", { name: "Опубликовать", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Опубликовано$/ }),
  ).toBeVisible();
  await publicPage.goto("/ru/news/" + id);
  await expect(
    publicPage.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await expect(
    publicPage.getByText("Первая строка", { exact: false }),
  ).toBeVisible();
  expect(
    await publicPage.evaluate(() =>
      Boolean((window as unknown as { newsInjected?: boolean }).newsInjected),
    ),
  ).toBe(false);
  await expect(
    publicPage.locator('form, input[name="titleRu"], textarea[name="bodyRu"]'),
  ).toHaveCount(0);
  await expect(
    publicPage.getByRole("link", { name: "Управление новостями", exact: true }),
  ).toHaveCount(0);
  await switchSiteLanguage(publicPage, "עברית");
  await expect(publicPage).toHaveURL(new RegExp("/he/news/" + id + "$"));
  await expect(
    publicPage.getByRole("heading", { name: "חדשות " + prefix, exact: true }),
  ).toBeVisible();
  await expect(publicPage).toHaveTitle("חדשות " + prefix + " · Mesto");
  await expect(
    publicPage.getByText("טקסט בעברית", { exact: false }),
  ).toBeVisible();
  await publicPage.goto("/he/news");
  await expect(
    publicPage.getByRole("heading", { name: "חדשות " + prefix, exact: true }),
  ).toBeVisible();
  await publicPage.goto("/ru/news/" + id);
  const stale = await page.context().newPage();
  await stale.goto("/ru/admin/news/" + id);
  await page
    .getByLabel("Заголовок на русском", { exact: true })
    .fill("Черновик " + prefix);
  await page
    .getByRole("button", { name: "Сохранить черновик", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Черновик сохранён$/ }),
  ).toBeVisible();
  await publicPage.reload();
  await expect(
    publicPage.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await stale
    .getByRole("button", { name: "Опубликовать", exact: true })
    .click();
  await expect(
    stale.getByRole("alert").filter({ hasText: "изменилась" }),
  ).toBeVisible();
  await stale.close();
  await page.getByRole("button", { name: "Опубликовать", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Опубликовано$/ }),
  ).toBeVisible();
  await publicPage.reload();
  await expect(
    publicPage.getByRole("heading", {
      name: "Черновик " + prefix,
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Снять с публикации", exact: true })
    .click();
  await expect(page.getByText("Черновик", { exact: true })).toBeVisible();
  expect((await publicPage.goto("/ru/news/" + id))?.status()).toBe(404);
  await page.getByRole("button", { name: "Опубликовать", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Опубликовано$/ }),
  ).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/he/admin/news/" + id);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/ru/admin/news/" + id);
  await page
    .getByRole("button", { name: "Удалить новость", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Подтвердить удаление", exact: true })
    .click();
  await expect(page).toHaveURL(/\/ru\/admin\/news$/);
  expect((await publicPage.goto("/ru/news/" + id))?.status()).toBe(404);
  await reader.close();
});

test("revoked role cannot submit an already open editor", async ({ page }) => {
  await login(page, emails[0]);
  await page.goto("/ru/admin/news/new");
  await page
    .getByLabel("Заголовок на русском", { exact: true })
    .fill(prefix + " revoked");
  await page.getByLabel("Текст на русском", { exact: true }).fill("Hidden");
  await service.from("account_roles").delete().eq("user_id", users[0]);
  await page.getByRole("button", { name: "Опубликовать", exact: true }).click();
  await expect(page.locator('input[name="titleRu"]')).toHaveCount(0);
  const result = await service
    .from("published_news")
    .select("id")
    .eq("title", prefix + " revoked");
  expect(result.data).toEqual([]);
});
