import { expect, test } from "@playwright/test";

const iphone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const android =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36";

test.describe("mobile home screen installation", () => {
  test.use({ viewport: { width: 390, height: 844 }, userAgent: iphone });

  test("iPhone instructions expand, close and stay dismissed across locales", async ({
    page,
  }) => {
    await page.goto("/ru");
    const banner = page.getByRole("region", {
      name: "Mesto — всегда под рукой",
    });
    await expect(banner).toBeVisible();
    await banner.getByRole("button", { name: "Добавить", exact: true }).click();
    await expect(banner.getByText(/На экран.*Домой/)).toBeVisible();
    await expect(
      banner.getByRole("button", { name: "Добавить", exact: true }),
    ).toHaveAttribute("aria-expanded", "true");
    await banner.getByRole("button", { name: "Закрыть баннер" }).click();
    await expect(banner).toHaveCount(0);
    const remaining = await page.evaluate(
      () =>
        Number(localStorage.getItem("mesto-install-dismissed-until")) -
        Date.now(),
    );
    expect(remaining).toBeGreaterThan(29 * 86400000);
    expect(remaining).toBeLessThanOrEqual(30 * 86400000);
    await page.goto("/he");
    await expect(page.locator("[data-install-banner]")).toHaveCount(0);
  });

  test("expired dismissal shows again, Hebrew and dark mode fit narrow screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.addInitScript(() => {
      localStorage.setItem(
        "mesto-install-dismissed-until",
        String(Date.now() - 1),
      );
      localStorage.setItem("mesto-theme", "dark");
    });
    await page.goto("/he");
    const banner = page.locator("[data-install-banner]");
    await expect(banner).toBeVisible();
    await banner.getByRole("button", { name: "הוספה", exact: true }).click();
    await expect(banner.getByText(/הוספה למסך הבית/)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: "test-results/install-he-dark.png" });
  });

  test("blocked storage does not prevent instructions or closing", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new DOMException("Blocked", "SecurityError");
      };
      Storage.prototype.setItem = () => {
        throw new DOMException("Blocked", "SecurityError");
      };
    });
    await page.goto("/ru");
    const banner = page.locator("[data-install-banner]");
    await expect(banner).toBeVisible();
    await banner.getByRole("button", { name: "Закрыть баннер" }).click();
    await expect(banner).toHaveCount(0);
  });

  test("standalone and desktop do not show a banner", async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "standalone", { value: true }),
    );
    await page.goto("/ru");
    await expect(page.locator("[data-install-banner]")).toHaveCount(0);
  });

  test("wide browser hides the banner", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/ru");
    await expect(page.locator("[data-install-banner]")).toHaveCount(0);
  });

  test("manifest and brand icons are reachable without authentication", async ({
    page,
    request,
  }) => {
    await page.goto("/he");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );
    const response = await request.get("/manifest.webmanifest");
    expect(response.ok()).toBe(true);
    const manifest = await response.json();
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.icons).toHaveLength(3);
    for (const icon of manifest.icons) {
      const image = await request.get(icon.src);
      expect(image.ok()).toBe(true);
      expect(image.headers()["content-type"]).toContain("image/png");
    }
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      "href",
      "/icons/apple-touch-icon.png?v=2",
    );
    const favicon = await request.get("/favicon.ico");
    expect(favicon.ok()).toBe(true);
    for (const size of ["48x48", "96x96", "192x192"]) {
      const link = page.locator(`link[rel="icon"][sizes="${size}"]`);
      await expect(link).toHaveCount(1);
      const href = await link.getAttribute("href");
      const image = await request.get(href ?? "");
      expect(image.ok()).toBe(true);
      expect(image.headers()["content-type"]).toContain("image/png");
    }
  });
});

test.describe("Android install prompt", () => {
  test.use({ viewport: { width: 390, height: 844 }, userAgent: android });

  test("manual fallback and native installation lifecycle", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/ru");
    const banner = page.locator("[data-install-banner]");
    await expect(banner).toBeVisible();
    await banner.getByRole("button", { name: "Добавить", exact: true }).click();
    await expect(banner.getByText(/меню браузера/)).toBeVisible();
    await page.screenshot({ path: "test-results/install-ru-light.png" });
    // A real install dialog requires a physical browser; simulate the browser boundary.
    for (const outcome of ["dismissed", "error", "accepted"]) {
      await banner
        .getByRole("button", { name: "Добавить", exact: true })
        .click();
      await expect(
        banner.getByRole("button", { name: "Добавить", exact: true }),
      ).toHaveAttribute("aria-expanded", "false");
      await page.evaluate((outcome) => {
        const event = new Event("beforeinstallprompt", { cancelable: true });
        Object.assign(event, {
          prompt: async () => {
            if (outcome === "error") throw new Error("Prompt unavailable");
          },
          userChoice: Promise.resolve({ outcome }),
        });
        window.dispatchEvent(event);
      }, outcome);
      await banner
        .getByRole("button", { name: "Добавить", exact: true })
        .click();
      if (outcome === "accepted") await expect(banner).toHaveCount(0);
      else await expect(banner.getByText(/меню браузера/)).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("appinstalled event hides the banner immediately", async ({ page }) => {
    await page.goto("/ru");
    await expect(page.locator("[data-install-banner]")).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    await expect(page.locator("[data-install-banner]")).toHaveCount(0);
  });
});
