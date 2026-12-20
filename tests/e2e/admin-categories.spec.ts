import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

const api = "http://127.0.0.1:54321";
const code = `3d-printing-test-${randomUUID().slice(0, 8)}`;
const email = `${code}@mesto.test`;
const password = "Local-Category-Tests-123!";
let service: SupabaseClient<Database>;
let userId: string;
test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    !process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")
  )
    throw new Error("Category browser tests require local Supabase");
  service = createClient<Database>(api, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error("Unable to create category fixture");
  userId = data.user.id;
  if (
    (
      await service
        .from("account_roles")
        .insert({ user_id: userId, role: "admin" })
    ).error
  )
    throw new Error("Unable to assign fixture role");
});
test.afterAll(async () => {
  if (service) {
    await service.from("categories").delete().eq("code", code);
    if (userId) await service.auth.admin.deleteUser(userId);
  }
});
test("admin hub, bilingual category lifecycle, conflicts and revoked access", async ({
  page,
  context,
}) => {
  await page.goto("/ru/admin/categories");
  // Signing in returns to the admin page that asked for it.
  await expect(page).toHaveURL(/\/ru\/login\?next=%2Fru%2Fadmin%2Fcategories$/);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/admin\/categories$/);
  await page.goto("/ru/admin");
  await expect(
    page.getByRole("heading", { name: "Управление сайтом", exact: true }),
  ).toBeVisible();
  await page
    .locator("section")
    .getByRole("link", { name: "Категории", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Добавить категорию", exact: true })
    .click();
  await page.getByLabel("Код категории", { exact: true }).fill(code);
  expect(
    await page
      .getByLabel("Код категории", { exact: true })
      .evaluate((input) => {
        const field = input as HTMLInputElement;
        new RegExp(field.pattern, "v");
        return field.checkValidity();
      }),
  ).toBe(true);
  await page
    .getByLabel("Название на русском", { exact: true })
    .fill("Тестовая услуга");
  await page
    .getByLabel("Название на иврите", { exact: true })
    .fill("שירות לבדיקה");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Категория сохранена.");
  await expect(
    page.getByLabel("Код категории", { exact: true }),
  ).toHaveAttribute("readonly", "");
  const stale = await context.newPage();
  await stale.goto(`/ru/admin/categories/${code}/edit`);
  await page
    .getByLabel("Название на русском", { exact: true })
    .fill("Обновлённая услуга");
  await page.getByLabel("Доступность", { exact: true }).selectOption("false");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByLabel("Доступность", { exact: true })).toHaveValue(
    "false",
  );
  await stale
    .getByLabel("Название на русском", { exact: true })
    .fill("Несохранённый текст");
  await stale.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(stale.getByRole("main").getByRole("alert")).toContainText(
    "другой вкладке",
  );
  await expect(
    stale.getByLabel("Название на русском", { exact: true }),
  ).toHaveValue("Несохранённый текст");
  await stale.close();
  await page.goto(`/ru/admin/categories?q=${code}&status=inactive`);
  await expect(
    page.getByText("Обновлённая услуга", { exact: true }),
  ).toBeVisible();
  await page.goto("/ru?view=catalog");
  await expect(
    page.locator(`select[name="category"] option[value="${code}"]`),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/he/admin/categories/${code}/edit`);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByLabel("זמינות", { exact: true }).selectOption("true");
  await page.getByRole("button", { name: "שמירה", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("התחום נשמר.");
  await service.from("account_roles").delete().eq("user_id", userId);
  await page.getByRole("button", { name: "שמירה", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /העמוד לא נמצא/ }),
  ).toBeVisible();
  expect(
    (
      await service
        .from("categories")
        .select("active")
        .eq("code", code)
        .single()
    ).data?.active,
  ).toBe(true);
});
