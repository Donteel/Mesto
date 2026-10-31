import { openHeaderMenu } from "./header-helpers";
import { test, expect } from "@playwright/test";

test("root redirects to Russian", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  expect(response?.headers()["referrer-policy"]).toBe(
    "strict-origin-when-cross-origin",
  );
  await expect(page).toHaveURL(/\/ru$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Покажите клиентам, что вы умеете.",
  );
});

test("liveness endpoint returns no configuration or account details", async ({
  request,
}) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(await response.json()).toEqual({ status: "ok" });
});

test("Hebrew switches language and uses RTL without horizontal overflow", async ({
  page,
}) => {
  await page.goto("/ru");
  await openHeaderMenu(page);
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "הראו ללקוחות מה אתם יודעים לעשות.",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("unsupported locales return 404", async ({ page }) => {
  const response = await page.goto("/en");
  expect(response?.status()).toBe(404);
});
