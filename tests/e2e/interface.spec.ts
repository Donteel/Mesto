import { test, expect } from "@playwright/test";
import { openHeaderMenu } from "./header-helpers";

test.beforeEach(async ({ context }) => {
  await context.addCookies([
    {
      name: "mesto-city",
      value: "tel-aviv",
      url: "http://127.0.0.1:3000",
      httpOnly: true,
    },
  ]);
});

test("existing introduction, calls to action and palette fonts remain intact", async ({
  page,
}) => {
  await page.goto("/ru");
  await expect(page.locator(".intro-title")).toHaveText(
    "Специалисты и клиенты — на связи.",
  );
  await expect(page.locator("#catalog-city")).toBeVisible();
  const hero = await page.locator(".home-intro").boundingBox(),
    catalog = await page.locator("#catalog").boundingBox();
  expect(hero!.y + hero!.height).toBeLessThan(catalog!.y + 1);
  await expect(
    page
      .locator(".intro-actions")
      .getByRole("link", { name: "Создать профиль", exact: true }),
  ).toHaveAttribute("href", "/ru/register?intent=specialist");
  await expect(
    page
      .locator(".intro-actions")
      .getByRole("link", { name: "Найти специалиста", exact: true }),
  ).toHaveAttribute("href", "#catalog");
  for (const [palette, family] of [
    ["sky", "Segoe UI"],
    ["tea", "Segoe UI"],
    ["lavender", "Segoe UI"],
    ["autumn", "Georgia"],
    ["graphite", "Segoe UI"],
    ["cream", "Georgia"],
  ]) {
    await page.evaluate((palette) => {
      document.documentElement.dataset.palette = palette;
    }, palette);
    expect(
      await page
        .locator("h1")
        .evaluate((element) => getComputedStyle(element).fontFamily),
    ).toContain(family);
  }
});

test("compact catalogue and authentication remain usable at 320px in both directions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  for (const locale of ["ru", "he"]) {
    await page.goto("/" + locale + "?view=catalog&q=zz-empty-interface-check");
    await expect(page.locator(".catalog-empty")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    for (const selector of [
      "#catalog-q",
      "#catalog-city",
      "#catalog-category",
      "form.catalog-filter button[type=submit]",
    ]) {
      const box = await page.locator(selector).boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(320);
    }
    await page.locator("#catalog-q").fill("тату");
    await page.locator("form.catalog-filter button[type=submit]").click();
    await expect
      .poll(() => new URL(page.url()).searchParams.get("q"))
      .toBe("тату");
    for (const path of ["login", "register", "forgot-password"]) {
      await page.goto("/" + locale + "/" + path);
      await expect(page.locator("#email")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(page.locator("#email")).toHaveAttribute("type", "email");
      if (path !== "forgot-password") {
        await page.locator("#password").fill("Local-visual-check");
        await page.locator('button[aria-controls="password"]').click();
        await expect(page.locator("#password")).toHaveAttribute("type", "text");
      }
      await openHeaderMenu(page);
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
    }
  }
});
