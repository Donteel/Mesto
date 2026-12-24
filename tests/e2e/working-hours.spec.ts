import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { textContrast } from "./contrast";
import { CONSENT_VERSION } from "../../src/features/consent/version";
const slug = "hours-" + randomUUID().slice(0, 8),
  email = slug + "@mesto.test",
  password = "Local-Hours-12345!";
let service: SupabaseClient<Database>,
  owner: SupabaseClient<Database>,
  id: string;
test.beforeAll(async () => {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
    throw new Error("Local fixtures only");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  service = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  owner = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  const made = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  if (!made.data.user) throw new Error("Fixture creation failed");
  id = made.data.user.id;
  expect(
    (await owner.auth.signInWithPassword({ email, password })).error,
  ).toBeNull();
  expect(
    (
      await owner.from("profiles").insert({
        slug,
        display_name: slug,
        description: "Test working hours",
        city_code: "haifa",
        category_code: "beauty",
      })
    ).error,
  ).toBeNull();
  expect(
    (await owner.rpc("publish_profile", { expected_revision: 1 })).error,
  ).toBeNull();
});
test.afterAll(async () => {
  if (id) expect((await service.auth.admin.deleteUser(id)).error).toBeNull();
});
test("hours validate, save and publish with days off, render RTL and can be removed", async ({
  page,
}) => {
  await page.goto(`/ru/p/${slug}`);
  await expect(
    page.getByRole("heading", { name: "График работы", exact: true }),
  ).toHaveCount(0);
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.waitForURL("**/ru/dashboard");
  await page
    .getByRole("link", { name: "Редактировать профиль", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Разделы настроек профиля" })
    .getByRole("link", { name: "График", exact: true })
    .click();
  const hours = page.locator("#working-hours");
  await hours.getByLabel("Указать график работы", { exact: true }).check();
  await hours.getByLabel("Воскресенье: С", { exact: true }).fill("10:00");
  await hours.getByLabel("Воскресенье: До", { exact: true }).fill("09:00");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  // Astryx fields keep their own (empty) live regions, so pick the form error.
  await expect(
    hours.getByRole("alert").filter({ hasText: "Окончание должно быть позже" }),
  ).toBeVisible();
  await hours.getByLabel("Воскресенье: До", { exact: true }).fill("16:30");
  await hours.getByLabel("Понедельник", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  // Saving a section of a visible profile publishes it immediately.
  await expect(
    page.getByText("Изменения сохранены и видны посетителям.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(
    (
      await owner
        .from("published_profiles")
        .select("working_hours")
        .eq("slug", slug)
        .single()
    ).data?.working_hours,
  ).not.toBeNull();
  await page.goto(`/ru/p/${slug}`);
  const block = page.getByRole("region", {
    name: "График работы",
    exact: true,
  });
  expect(await textContrast(block.locator("p"))).toBeGreaterThanOrEqual(4.5);
  await expect(block).toContainText("10:00–16:30");
  await expect(
    block.locator("dl > div").filter({ hasText: "Понедельник" }),
  ).toContainText("Выходной");
  await block.screenshot({ path: test.info().outputPath("hours-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/he/p/${slug}`);
  await expect(
    page.getByRole("region", { name: "שעות פעילות", exact: true }),
  ).toContainText("10:00–16:30");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("hours-mobile-he.png"),
    fullPage: true,
  });
  await page.goto("/ru/dashboard/profile#hours");
  await expect(
    hours.getByLabel("Воскресенье: До", { exact: true }),
  ).toHaveValue("16:30");
  await hours.getByLabel("Указать график работы", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  // Saving a section of a visible profile publishes it immediately.
  await expect(
    page.getByText("Изменения сохранены и видны посетителям.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.goto(`/ru/p/${slug}`);
  await expect(
    page.getByRole("heading", { name: "График работы", exact: true }),
  ).toHaveCount(0);
});
test("hours fields that fail to download can be tried again without losing edits", async ({
  page,
}) => {
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.waitForURL("**/ru/dashboard");
  await page.goto("/ru/dashboard/profile", { waitUntil: "networkidle" });
  await page.locator("#displayName").fill("Несохранённое имя");
  await page.route("**/_next/static/**", (route) => route.abort());
  await page
    .getByRole("navigation", { name: "Разделы настроек профиля" })
    .getByRole("link", { name: "График", exact: true })
    .click();
  const hours = page.locator("#working-hours");
  await expect(hours.getByRole("alert")).toContainText("Не удалось загрузить.");
  await page.unroute("**/_next/static/**");
  await hours.getByRole("button", { name: "Попробовать снова" }).click();
  await expect(
    hours.getByLabel("Указать график работы", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("#displayName")).toHaveValue("Несохранённое имя");
});
