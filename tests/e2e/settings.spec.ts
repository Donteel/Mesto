import { test, expect } from "@playwright/test";
import {
  openHeaderMenu,
  openSettingsPage,
  returnFromSettings,
} from "./header-helpers";

test("settings replace menu controls and retain source filters after changing language", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/ru?view=catalog&city=il-7700&q=repair", {
    waitUntil: "commit",
  });
  await openHeaderMenu(page);
  const menu = page.getByRole("dialog", { name: "Меню", exact: true });
  await expect(
    menu.getByRole("link", { name: "Настройки", exact: true }),
  ).toBeVisible();
  await expect(menu.getByRole("group")).toHaveCount(0);
  await openSettingsPage(page);
  await expect(menu).toHaveCount(0);
  await expect(page).toHaveTitle("Настройки · Mesto");
  await page.getByRole("button", { name: "Графит", exact: true }).click();
  await page
    .getByRole("main")
    .getByRole("button", { name: "Включить тёмную тему", exact: true })
    .click();
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute(
    "data-palette",
    "graphite",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page).toHaveTitle("הגדרות · Mesto");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await returnFromSettings(page);
  await expect(page).toHaveURL(/\/he\?view=catalog&city=il-7700&q=repair$/);
  expect(errors).toEqual([]);
});

test("settings are public, responsive and keyboard accessible in both languages", async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const locale of ["ru", "he"]) {
      const response = await page.goto(`/${locale}/settings`, {
        waitUntil: "commit",
      });
      expect(response?.status()).toBe(200);
      expect(response?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        locale === "ru" ? "Настройки" : "הגדרות",
      );
      await expect(
        page
          .getByRole("group", {
            name: locale === "ru" ? "Стиль сайта" : "סגנון האתר",
            exact: true,
          })
          .getByRole("button"),
      ).toHaveCount(6);
      const languages = page
        .getByRole("group", {
          name: locale === "ru" ? "Язык сайта" : "שפת האתר",
          exact: true,
        })
        .getByRole("link");
      for (const link of await languages.all())
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const theme = page.getByRole("main").getByRole("button", {
        name: locale === "ru" ? "Включить тёмную тему" : "מעבר למצב כהה",
        exact: true,
      });
      await theme.focus();
      await theme.press("Enter");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      if (width === 390 && locale === "he")
        await page.screenshot({
          path: test.info().outputPath("settings-mobile-he-dark.png"),
          fullPage: true,
        });
      await page
        .getByRole("main")
        .getByRole("button", {
          name: locale === "ru" ? "Включить светлую тему" : "מעבר למצב בהיר",
          exact: true,
        })
        .click();
      if (width === 1280 && locale === "ru")
        await page.screenshot({
          path: test.info().outputPath("settings-desktop-ru.png"),
          fullPage: true,
        });
    }
  }
});
