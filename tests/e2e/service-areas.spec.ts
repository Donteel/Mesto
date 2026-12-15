import { chooseSearchOption } from "./search-select-helpers";
import { openCatalogFilters } from "./catalog-helpers";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";
const token = "area-" + randomUUID().slice(0, 8),
  email = token + "@mesto.test",
  password = "Local-Area-12345!";
let service: SupabaseClient<Database>,
  owner: SupabaseClient<Database>,
  userId: string;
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
  if (!made.data.user) throw new Error("Unable to create fixture");
  userId = made.data.user.id;
  expect(
    (await owner.auth.signInWithPassword({ email, password })).error,
  ).toBeNull();
  expect(
    (
      await owner.from("profiles").insert({
        slug: token,
        display_name: token,
        description: "Выездные услуги",
        service_city_codes: ["il-7600"],
        category_code: "beauty",
      })
    ).error,
  ).toBeNull();
  expect(
    (await owner.rpc("publish_profile", { expected_revision: 1 })).error,
  ).toBeNull();
});
test.afterAll(async () => {
  if (userId)
    expect((await service.auth.admin.deleteUser(userId)).error).toBeNull();
});
test("service territory saves and publishes, filters by city/zone/country and works in RTL", async ({
  page,
}) => {
  async function signIn() {
    await page.goto("/ru/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await page.waitForURL("**/ru/dashboard");
  }
  await signIn();
  await page
    .getByRole("link", { name: "Редактировать профиль", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Разделы настроек профиля" })
    .getByRole("link", { name: "Контактные данные", exact: true })
    .click();
  await expect(page.locator("#cityCode, [name=cityCode]")).toHaveCount(0);
  const area = page.locator("#service-areas");
  await area.getByLabel("Север", { exact: true }).check();
  await area.locator("#service-city-search").fill("Эйлат");
  await area.getByLabel("Эйлат", { exact: true }).check();
  await area.screenshot({ path: test.info().outputPath("areas-desktop.png") });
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
        .select("service_region_codes")
        .eq("slug", token)
        .single()
    ).data?.service_region_codes,
  ).toEqual(["north"]);
  // Professionals enter their dashboard from the home URL. Search as a visitor.
  await page.context().clearCookies();
  for (const [city, count] of [
    ["il-7600", 1],
    ["il-2600", 1],
    ["beer-sheva", 0],
    ["zone-north", 1],
    ["zone-south", 1],
  ] as const) {
    const rpc = await owner.rpc("search_catalog", { search_text: token, city });
    expect(rpc.error).toBeNull();
    expect(rpc.data, `RPC ${city}`).toHaveLength(count);
    await page.goto(`/ru?q=${token}&city=${city}`);
    // Count matches only; an empty city may still list regional recommendations.
    await expect(page.locator(".catalog-status"), `UI ${city}`).toHaveText(
      `Найдено специалистов: ${count}`,
    );
  }
  await page.goto(`/ru/p/${token}`);
  await expect(
    page.getByRole("heading", { name: "Территория работы", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Север · Эйлат", { exact: true })).toBeVisible();
  await signIn();
  await page.goto("/ru/dashboard/profile#contacts");
  await expect(area.getByLabel("Север", { exact: true })).toBeChecked();
  await expect(
    area.getByRole("button", { name: "Убрать: Эйлат", exact: true }),
  ).toBeVisible();
  await area.getByLabel("Вся страна", { exact: true }).check();
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  // Saving a section of a visible profile publishes it immediately.
  await expect(
    page.getByText("Изменения сохранены и видны посетителям.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.context().clearCookies();
  await page.goto(`/ru?q=${token}&city=jerusalem`);
  await expect(page.locator("article")).toHaveCount(1);
  await openCatalogFilters(page);
  await chooseSearchOption(page, "catalog-city", "נהרייה", "Нагария");
  await page
    .getByRole("button", { name: "Найти специалиста", exact: true })
    .click();
  await expect(page).toHaveURL(/city=il-9100/);
  await expect(page.locator("article")).toHaveCount(1);
  await signIn();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/he/dashboard/profile#contacts");
  await expect(page.locator("#cityCode, [name=cityCode]")).toHaveCount(0);
  await expect(
    page.locator("#service-areas").getByLabel("כל הארץ", { exact: true }),
  ).toBeChecked();
  await page
    .locator("#service-areas")
    .getByLabel("כל הארץ", { exact: true })
    .uncheck();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("areas-mobile-he.png"),
    fullPage: true,
  });
});
