import { test, expect } from "@playwright/test";
import { openHeaderMenu } from "./header-helpers";

test.beforeEach(async ({ context }) => {
  await context.addCookies([
    {
      name: "mesto-city",
      value: "il-7700",
      url: "http://127.0.0.1:3000",
      httpOnly: true,
    },
  ]);
});

test("mobile header keeps city and labelled account on one row even with a long city", async ({
  page,
  context,
}) => {
  await page.goto("/ru?view=catalog");
  await expect(page.locator("#catalog-city")).toBeVisible();
  const longCity = await page.locator("#catalog-city option").evaluateAll(
    (options) =>
      options
        .filter(
          (option) =>
            (option as HTMLOptionElement).value &&
            !(option as HTMLOptionElement).value.startsWith("zone:"),
        )
        .sort(
          (a, b) => (b.textContent?.length ?? 0) - (a.textContent?.length ?? 0),
        )
        .map((option) => (option as HTMLOptionElement).value)[0],
  );
  await context.addCookies([
    {
      name: "mesto-city",
      value: longCity,
      url: "http://127.0.0.1:3000",
      httpOnly: true,
    },
  ]);
  for (const width of [320, 390, 430, 768, 1440]) {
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

test("menu preserves search and city across language changes and appearance remains available", async ({
  page,
}) => {
  await page.goto("/ru?view=catalog&city=il-7700&q=repair");
  await openHeaderMenu(page);
  await page
    .getByRole("button", { name: "Чёрный графит", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Меню", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Включить тёмную тему", exact: true })
    .click();
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page).toHaveURL(/\/he\?.*city=il-7700.*q=repair/);
  await expect(page.locator("html")).toHaveAttribute(
    "data-palette",
    "graphite",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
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
