import { openHeaderMenu } from "./header-helpers";
import { test, expect } from "@playwright/test";
const ids = ["sky", "tea", "lavender", "autumn", "graphite", "cream"];
const names = [
  "Небесный",
  "Шалфей",
  "Лаванда",
  "Терракота",
  "Графит",
  "Песочный",
];
function contrast(a: string, b: string) {
  const luminance = (hex: string) => {
    const c = (
      hex.length === 4
        ? "#" + [...hex.slice(1)].map((c) => c + c).join("")
        : hex
    )
      .match(/[0-9a-f]{2}/gi)!
      .map((v) => parseInt(v, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  };
  const values = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (values[1] + 0.05) / (values[0] + 0.05);
}

test("visitors without a manual choice get light sage regardless of system theme", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/ru");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-palette", "tea");
  expect(
    await page.evaluate(() => localStorage.getItem("mesto-theme")),
  ).toBeNull();
  await openHeaderMenu(page);
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-palette", "tea");
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await openHeaderMenu(page);
  await page
    .getByRole("button", { name: "מעבר למצב כהה", exact: true })
    .click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("blocked storage uses the site standard and preserves a manual choice during navigation", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await page.goto("/ru");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-palette", "tea");
  await openHeaderMenu(page);
  await page
    .getByRole("button", { name: "Включить тёмную тему", exact: true })
    .click();
  await page.getByRole("button", { name: "Графит", exact: true }).click();
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute(
    "data-palette",
    "graphite",
  );
});
test("six site palettes have readable light/dark surfaces and survive reload and language changes", async ({
  page,
}) => {
  await page.goto("/ru");
  await openHeaderMenu(page);
  const backgrounds = new Set<string>();
  for (const mode of ["light", "dark"]) {
    await page.evaluate((mode) => {
      localStorage.setItem("mesto-theme", mode);
      document.documentElement.dataset.theme = mode;
    }, mode);
    for (const id of ids) {
      await page
        .getByRole("button", { name: names[ids.indexOf(id)], exact: true })
        .click();
      await expect(page.locator("html")).toHaveAttribute("data-palette", id);
      const tokens = await page.locator("html").evaluate((el) => {
        const s = getComputedStyle(el);
        return Object.fromEntries(
          [
            "background",
            "foreground",
            "surface",
            "muted",
            "primary",
            "primary-foreground",
          ].map((k) => [k, s.getPropertyValue("--" + k).trim()]),
        );
      });
      backgrounds.add(tokens.background);
      for (const surface of ["background", "surface", "muted"])
        expect(
          contrast(tokens.foreground, tokens[surface]),
        ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(tokens.primary, tokens["primary-foreground"]),
      ).toBeGreaterThanOrEqual(4.5);
    }
  }
  expect(backgrounds.size).toBe(12);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "cream");
  await openHeaderMenu(page);
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "cream");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("mobile language and appearance settings stay inside the viewport", async ({
  page,
}) => {
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    for (const locale of ["ru", "he"]) {
      await page.goto("/" + locale);
      await page.evaluate(() => scrollTo(0, 600));
      await page.evaluate(() => scrollTo(0, 0));
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await openHeaderMenu(page);
      const dialog = page.getByRole("dialog", {
        name: locale === "ru" ? "Меню" : "תפריט",
        exact: true,
      });
      const links = dialog
        .getByRole("group", {
          name: locale === "ru" ? "Язык сайта" : "שפת האתר",
          exact: true,
        })
        .getByRole("link");
      const a = await links.nth(0).boundingBox(),
        b = await links.nth(1).boundingBox();
      expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
      expect(b!.height).toBeGreaterThanOrEqual(44);
      const popup = await dialog.boundingBox();
      expect(popup!.x).toBeGreaterThanOrEqual(15);
      expect(popup!.x + popup!.width).toBeLessThanOrEqual(width - 15);
      await expect(
        dialog
          .getByRole("group", {
            name: locale === "ru" ? "Стиль сайта" : "סגנון האתר",
            exact: true,
          })
          .getByRole("button"),
      ).toHaveCount(6);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    }
  }
});

test("guests see neutral copy without a messages link or unread polling", async ({
  page,
}) => {
  const unread: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/messages/unread")
      unread.push(r.url());
  });
  await page.goto("/ru");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Ваша страница услуг — бесплатно.",
  );
  await expect(
    page
      .locator("header")
      .getByRole("link", { name: "Личный кабинет", exact: true }),
  ).toBeVisible();
  await openHeaderMenu(page);
  await expect(
    page
      .getByRole("dialog")
      .getByRole("link", { name: "Сообщения", exact: true }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("group", { name: "Стиль сайта", exact: true })
      .getByRole("button"),
  ).toHaveCount(6);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Меню", exact: true }),
  ).toHaveCount(0);
  expect(unread).toEqual([]);
});
