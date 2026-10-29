import { test, expect } from "@playwright/test";
const ids = ["sky", "tea", "lavender", "autumn", "graphite", "cream"];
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
test("six site palettes have readable light/dark surfaces and survive reload and language changes", async ({
  page,
}) => {
  await page.goto("/ru");
  const backgrounds = new Set<string>();
  for (const mode of ["light", "dark"]) {
    await page.evaluate((mode) => {
      localStorage.setItem("mesto-theme", mode);
      document.documentElement.dataset.theme = mode;
    }, mode);
    for (const id of ids) {
      await page
        .getByRole("combobox", { name: "Стиль сайта", exact: true })
        .selectOption(id);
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
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "cream");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
test("mobile language buttons stay together after scrolling", async ({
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
      const links = page.locator('[role="group"]').getByRole("link");
      const a = await links.nth(0).boundingBox(),
        b = await links.nth(1).boundingBox();
      expect(a).not.toBeNull();
      expect(b).not.toBeNull();
      expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
      expect(b!.height).toBeGreaterThanOrEqual(35);
    }
  }
});
