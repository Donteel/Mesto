import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
const slug = "theme-" + randomUUID().slice(0, 8),
  email = slug + "@mesto.test",
  password = "Local-Theme-12345!";
let service: SupabaseClient<Database>, id: string;
test.beforeAll(async () => {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
    throw new Error("Local fixtures only");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  service = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  const made = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (!made.data.user) throw new Error("Fixture creation failed");
  id = made.data.user.id;
  const owner = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  expect(
    (await owner.auth.signInWithPassword({ email, password })).error,
  ).toBeNull();
  expect(
    (
      await owner.from("profiles").insert({
        slug,
        display_name: "Theme test",
        description: "Test profile appearance",
        city_code: "haifa",
        category_code: "beauty",
        theme_color: "#A0522D",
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
test("system preference, manual switch, reload, language and RTL preserve theme", async ({
  page,
}) => {
  const hydration: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /hydration|didn't match/i.test(m.text()))
      hydration.push(m.text());
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/ru");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(227, 237, 230)");
  await expect(page.locator(".catalog-filter")).toHaveCSS(
    "background-color",
    "rgb(26, 41, 35)",
  );
  await page.screenshot({
    path: test.info().outputPath("dark-catalog.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Включить светлую тему", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page
    .getByRole("button", { name: "Включить тёмную тему", exact: true })
    .click();
  await page.emulateMedia({ colorScheme: "light" });
  for (const language of ["עברית", "Русский", "עברית"]) {
    await page.getByRole("link", { name: language, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await page.evaluate(() => localStorage.getItem("mesto-theme"))).toBe(
      "dark",
    );
  }
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/he/p/${slug}`);
  await expect(page.locator("article .surface-card")).toHaveCSS(
    "background-color",
    "rgb(26, 41, 35)",
  );
  await expect(page.locator("article > div > div").first()).toHaveCSS(
    "background-color",
    "rgb(160, 82, 45)",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("dark-profile-mobile-he.png"),
    fullPage: true,
  });
  expect(hydration).toEqual([]);
});
test("dark account, editor and messages retain readable surfaces and preference", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.waitForURL("**/ru/dashboard");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("article.surface-card")).toHaveCSS(
    "background-color",
    "rgb(26, 41, 35)",
  );
  await page
    .getByRole("link", { name: "Редактировать профиль", exact: true })
    .click();
  await expect(page.locator("#displayName")).toHaveCSS(
    "background-color",
    "rgb(26, 41, 35)",
  );
  await expect(page.locator("#description")).toHaveCSS(
    "color",
    "rgb(227, 237, 230)",
  );
  await page
    .locator("#working-hours")
    .screenshot({ path: test.info().outputPath("dark-editor.png") });
  await page
    .getByRole("navigation", { name: "Разделы кабинета", exact: true })
    .getByRole("link", { name: "Сообщения", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Сообщения", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".surface-card").last()).toHaveCSS(
    "background-color",
    "rgb(26, 41, 35)",
  );
  await page
    .getByRole("button", { name: "Включить светлую тему", exact: true })
    .click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
