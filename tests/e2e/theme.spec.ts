import {
  openHeaderMenu,
  setSiteTheme,
  setSitePalette,
  switchSiteLanguage,
} from "./header-helpers";
import { textContrast } from "./contrast";
import { readTeamWelcome } from "./team-helpers";
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test("profile typography and geometry stay identical across palettes", async ({
  page,
}) => {
  const palettes = ["tea", "sky", "lavender", "autumn", "graphite", "cream"];
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const locale of ["ru", "he"]) {
      await page.goto(`/${locale}/p/${slug}`);
      const profile = page.locator("article[data-palette]");
      await expect(profile.locator("h1")).toBeVisible();
      const measure = () =>
        profile.evaluate((article) => {
          const properties = [
            "font-family",
            "font-size",
            "font-weight",
            "line-height",
            "letter-spacing",
            "width",
            "height",
            "padding",
            "margin",
            "border-radius",
            "gap",
          ];
          return [article, ...article.querySelectorAll("*")].map((element) => {
            const style = getComputedStyle(element);
            return Object.fromEntries(
              properties.map((name) => [name, style.getPropertyValue(name)]),
            );
          });
        });
      let baseline: Awaited<ReturnType<typeof measure>> | undefined;
      for (const theme of ["light", "dark"]) {
        for (const site of palettes) {
          for (const local of palettes) {
            await page.evaluate(
              ({ theme, site, local }) => {
                document.documentElement.dataset.theme = theme;
                document.documentElement.dataset.palette = site;
                document.querySelector<HTMLElement>(
                  "article[data-palette]",
                )!.dataset.palette = local;
              },
              { theme, site, local },
            );
            const geometry = await measure();
            baseline ??= geometry;
            expect(
              geometry,
              `${width}px ${locale} ${theme} ${site}/${local}`,
            ).toEqual(baseline);
          }
        }
      }
    }
  }
});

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
    user_metadata: { consent_version: CONSENT_VERSION },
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
  const category = await owner
    .from("categories")
    .select("code")
    .eq("active", true)
    .limit(1)
    .single();
  expect(category.error).toBeNull();
  expect(
    (
      await owner.from("profiles").insert({
        slug,
        display_name: "Theme test",
        description: "Test profile appearance",
        city_code: "haifa",
        category_code: category.data!.code,
        theme_color: "#A0522D",
      })
    ).error,
  ).toBeNull();
  expect(
    (await owner.rpc("publish_profile", { expected_revision: 1 })).error,
  ).toBeNull();
  await readTeamWelcome(owner);
});
test.afterAll(async () => {
  if (id) expect((await service.auth.admin.deleteUser(id)).error).toBeNull();
});
test("site default, manual switch, reload, language and RTL preserve theme", async ({
  page,
}) => {
  const hydration: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /hydration|didn't match/i.test(m.text()))
      hydration.push(m.text());
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/ru");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await setSiteTheme(page, "Включить тёмную тему");
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(229, 238, 245)");
  await expect(page.locator(".catalog-filter")).toHaveCSS(
    "background-color",
    "rgb(32, 45, 59)",
  );
  await page.screenshot({
    path: test.info().outputPath("dark-catalog.png"),
    fullPage: true,
  });
  await setSiteTheme(page, "Включить светлую тему");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await setSiteTheme(page, "Включить тёмную тему");
  await page.emulateMedia({ colorScheme: "light" });
  for (const language of ["עברית", "Русский", "עברית"]) {
    await switchSiteLanguage(page, language);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await page.evaluate(() => localStorage.getItem("mesto-theme"))).toBe(
      "dark",
    );
  }
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/he/p/${slug}`);
  // The whole public profile takes the specialist's palette, in dark mode too.
  await expect(page.locator("article[data-palette]")).toHaveCSS(
    "background-color",
    "rgb(43, 33, 28)",
  );
  await expect(page.locator("article .profile-icon-action").first()).toHaveCSS(
    "background-color",
    "rgb(58, 45, 37)",
  );
  await expect(page.locator("article[data-palette]")).toHaveAttribute(
    "data-palette",
    "autumn",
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
  await setSiteTheme(page, "Включить тёмную тему");
  await page.keyboard.press("Escape");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.waitForURL("**/ru/dashboard");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  // The owner's page is the profile itself, not a card: its text stays
  // readable on the dark page background.
  const ownerPage = page.locator("article.profile-owner-view");
  await expect(ownerPage).toBeVisible();
  expect(await textContrast(ownerPage)).toBeGreaterThanOrEqual(4.5);
  expect(
    await textContrast(ownerPage.locator("#profile-name")),
  ).toBeGreaterThanOrEqual(4.5);
  await page
    .getByRole("link", { name: "Редактировать профиль", exact: true })
    .click();
  await expect(page.locator("#displayName")).toHaveCSS(
    "background-color",
    "rgb(32, 45, 59)",
  );
  await expect(page.locator("#description")).toHaveCSS(
    "color",
    "rgb(229, 238, 245)",
  );
  await page
    .locator("#profile-section-form")
    .screenshot({ path: test.info().outputPath("dark-editor.png") });
  // Account navigation lives in the header menu.
  await openHeaderMenu(page);
  await page
    .getByRole("navigation", { name: "Разделы кабинета", exact: true })
    .getByRole("link", { name: "Сообщения", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Сообщения", exact: true }),
  ).toBeVisible();
  // The messenger workspace is the messages page surface.
  await expect(page.locator("section[data-conversation]")).toHaveCSS(
    "background-color",
    "rgb(32, 45, 59)",
  );
  await setSiteTheme(page, "Включить светлую тему");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("profile editor order, reverted edits and saved palette publication", async ({
  page,
}) => {
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.waitForURL("**/ru/dashboard");
  await page
    .locator("header")
    .getByRole("link", { name: "Найти специалиста", exact: true })
    .click();
  await expect(page).toHaveURL(/\/ru\?view=catalog#catalog$/);
  await page.locator("#catalog-q").fill("Theme");
  await page.locator("form.catalog-filter button[type=submit]").click();
  await expect(page).toHaveURL(/view=catalog.*q=Theme/);
  await expect(
    page.getByRole("heading", { name: "Каталог специалистов", exact: true }),
  ).toBeVisible();
  await page.locator("form.catalog-filter").getByRole("link").click();
  await expect(page).toHaveURL(/view=catalog#catalog$/);
  await openHeaderMenu(page);
  await expect(
    page
      .getByRole("dialog", { name: "Меню", exact: true })
      .getByRole("link", { name: "Сообщения", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/ru/dashboard/profile");
  const sectionStatus = page.getByText(
    /^В этом разделе (есть несохранённые изменения|нет изменений)\.$/,
  );
  await expect(sectionStatus).toHaveText("В этом разделе нет изменений.");
  const positions = await page.evaluate(() => {
    const description = document.querySelector("#description")!,
      avatar = document.querySelector('input[type="file"]')!,
      category = document.querySelector("#categoryCode")!,
      visibility = document.querySelector("#profile-visibility")!;
    return {
      afterDescription: !!(
        description.compareDocumentPosition(avatar) &
        Node.DOCUMENT_POSITION_FOLLOWING
      ),
      beforeCategory: !!(
        avatar.compareDocumentPosition(category) &
        Node.DOCUMENT_POSITION_FOLLOWING
      ),
      visibilityLast: !visibility.parentElement!.nextElementSibling,
    };
  });
  expect(positions).toEqual({
    afterDescription: true,
    beforeCategory: true,
    visibilityLast: true,
  });
  await expect(page.locator("#avatar-hint")).toContainText("800");
  await expect(page.locator("#cover-hint")).toContainText("1600");
  const initial = await page.locator("#displayName").inputValue();
  await page.locator("#displayName").fill(initial + " edit");
  await expect(sectionStatus).toHaveText(
    "В этом разделе есть несохранённые изменения.",
  );
  await page.locator("#displayName").fill(initial);
  await expect(sectionStatus).toHaveText("В этом разделе нет изменений.");
  await page.locator('input[name="themeColor"][value="#7C3AED"]').check();
  // Saving a section of a visible profile publishes it immediately.
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByText("Изменения сохранены и видны посетителям.", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(
      async () =>
        (
          await service
            .from("published_profiles")
            .select("theme_color")
            .eq("slug", slug)
            .single()
        ).data?.theme_color,
    )
    .toBe("#7C3AED");
  await page.goto("/ru/p/" + slug);
  await setSitePalette(page, "Песочный");
  await expect(page.locator("html")).toHaveAttribute("data-palette", "cream");
  await expect(page.locator("article[data-palette]")).toHaveAttribute(
    "data-palette",
    "lavender",
  );
  await setSiteTheme(page, "Включить тёмную тему");
  await expect(page.locator("article[data-palette]")).toHaveCSS(
    "background-color",
    "rgb(35, 30, 43)",
  );
  await expect(page.locator("article .profile-icon-action").first()).toHaveCSS(
    "background-color",
    "rgb(48, 41, 56)",
  );
  await page.screenshot({
    path: test.info().outputPath("profile-lavender-dark.png"),
    animations: "disabled",
    fullPage: true,
  });
  await setSiteTheme(page, "Включить светлую тему");
  await page.screenshot({
    path: test.info().outputPath("profile-lavender-light.png"),
    animations: "disabled",
    fullPage: true,
  });
});
