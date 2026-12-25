import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { test, expect } from "@playwright/test";
import { openHeaderMenu } from "./header-helpers";
import { openCatalogFilters } from "./catalog-helpers";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([
    {
      name: "mesto-city",
      value: "il-7700",
      url: baseURL!,
      httpOnly: true,
    },
  ]);
});

test("mobile header keeps city and labelled account on one row even with a long city", async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto("/ru?view=catalog");
  await openCatalogFilters(page);
  await expect(
    page.locator('[data-search-select="catalog-city"]'),
  ).toBeVisible();
  // The longest active city name, straight from the reference table.
  const cities = await createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
    .from("cities")
    .select("code,name_ru")
    .eq("active", true)
    .limit(5000);
  expect(cities.error).toBeNull();
  const longCity = [...cities.data!].sort(
    (a, b) => b.name_ru.length - a.name_ru.length,
  )[0].code;
  await context.addCookies([
    {
      name: "mesto-city",
      value: longCity,
      url: baseURL!,
      httpOnly: true,
    },
  ]);
  for (const width of [320, 360, 375, 390, 430, 640, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const locale of ["ru", "he"]) {
      await page.goto("/" + locale);
      const header = page.locator("header");
      const account = header.locator(".header-account-link");
      await expect(account).toBeVisible();
      const city = await header
        .locator("[data-visitor-city-toggle]")
        .boundingBox();
      const office = await account.boundingBox();
      const menu = await header
        .locator("[data-header-menu-trigger]")
        .boundingBox();
      expect((await header.boundingBox())!.height).toBeLessThanOrEqual(
        width < 640 ? 80 : 96,
      );
      for (const box of [city, office, menu]) {
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
      expect(Math.abs(city!.y - office!.y)).toBeLessThan(2);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
});

test("the header switches dark mode and the choice stays", async ({ page }) => {
  for (const [locale, dark, light] of [
    ["ru", "Включить тёмную тему", "Включить светлую тему"],
    ["he", "מעבר למצב כהה", "מעבר למצב בהיר"],
  ]) {
    await page.goto(`/${locale}`);
    const header = page.getByRole("banner");
    await header.getByRole("button", { name: dark, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await header.getByRole("button", { name: light, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  }
});

test("keyboard menu closes with Escape and restores focus without motion", async ({
  page,
}) => {
  await page.goto("/ru");
  const trigger = page.locator("[data-header-menu-trigger]");
  await trigger.focus();
  await trigger.press("Enter");
  const popup = page.getByRole("dialog", { name: "Меню", exact: true });
  await expect(popup).toBeFocused();
  expect(
    await popup.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    ),
  ).toBe("0s");
  await page.keyboard.press("Tab");
  await expect(
    popup.getByRole("button", { name: "Закрыть меню", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

for (const popup of ["menu", "language"] as const)
  test(`going back closes the open ${popup} popup`, async ({ page }) => {
    await page.goto("/ru/news");
    await openHeaderMenu(page);
    await page
      .getByRole("dialog", { name: "Меню", exact: true })
      .getByRole("link", { name: "Вопросы и ответы", exact: true })
      .click();
    await expect(page).toHaveURL(/\/ru\/questions$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    if (popup === "menu") await openHeaderMenu(page);
    else
      await page
        .getByRole("button", { name: "Сменить язык, сейчас: Русский" })
        .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/ru\/news$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

test("opening city dismisses the menu and gives the city dialog focus", async ({
  page,
}) => {
  await page.goto("/ru");
  await openHeaderMenu(page);
  await page.locator("[data-visitor-city-toggle]").click();
  await expect(
    page.getByRole("dialog", { name: "Меню", exact: true }),
  ).toHaveCount(0);
  const city = page.getByRole("dialog", {
    name: "Выберите город",
    exact: true,
  });
  await expect(city).toBeVisible();
  expect(
    await city.evaluate((element) => element.contains(document.activeElement)),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(city).toHaveCount(0);
});

test("a new visitor can dismiss the city picker without saving a preference", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  let saves = 0;
  await page.route("**/*", async (route) => {
    if (route.request().headers()["next-action"]) {
      saves++;
      await route.fulfill({ status: 503, body: "Unavailable" });
    } else await route.continue();
  });
  await page.goto("/ru");
  const trigger = page.locator("[data-visitor-city-toggle]");
  for (const dismiss of ["Escape", "button"] as const) {
    await trigger.click();
    const dialog = page.getByRole("dialog", {
      name: "Выберите город",
      exact: true,
    });
    await expect(dialog).toBeVisible();
    if (dismiss === "Escape") await page.keyboard.press("Escape");
    else
      await dialog
        .getByRole("button", { name: "Закрыть", exact: true })
        .click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
  expect(saves).toBe(0);
});
