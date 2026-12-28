import { expect, test, type Page } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

// Nothing leaves for Google: the script is answered here.
async function watchGoogle(page: Page) {
  const requests: string[] = [];
  await page.route(/googletagmanager|google-analytics/, (route) => {
    requests.push(route.request().url());
    return route.fulfill({ contentType: "text/javascript", body: "" });
  });
  return requests;
}
const notice = (page: Page) => page.locator("[data-cookie-notice-bar]");

test("Google Analytics loads only after acceptance and can be turned off", async ({
  page,
  context,
}) => {
  const google = await watchGoogle(page);
  await page.goto("/ru/about");
  await expect(notice(page)).toBeVisible();
  expect(google).toEqual([]);
  await page.getByRole("button", { name: "Принять", exact: true }).click();
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(() => google.length).toBe(1);
  await page.goto("/ru/settings");
  const setting = page.getByRole("checkbox", {
    name: "Разрешить Google Analytics",
  });
  await expect(setting).toBeChecked();
  await expect(notice(page)).toHaveCount(0);
  await context.addCookies([
    { name: "_ga", value: "GA1.1.1", url: "http://127.0.0.1:3000" },
  ]);
  await setting.uncheck();
  await expect
    .poll(async () => (await context.cookies()).map((cookie) => cookie.name))
    .not.toContain("_ga");
  google.length = 0;
  await page.reload();
  await expect(setting).not.toBeChecked();
  await expect(setting).toBeEnabled();
  expect(google).toEqual([]);
});

test("only necessary keeps Google off and the notice fits a narrow Hebrew screen", async ({
  page,
}) => {
  const google = await watchGoogle(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/he/about");
  await expect(notice(page)).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "רק הכרחיים", exact: true }).click();
  await page.goto("/ru/about");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(notice(page)).toHaveCount(0);
  expect(google).toEqual([]);
});

test("Do Not Track is a refusal, so nothing is asked", async ({ page }) => {
  const google = await watchGoogle(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "doNotTrack", { value: "1" }),
  );
  await page.goto("/ru/settings");
  await expect(
    page.getByRole("checkbox", { name: "Разрешить Google Analytics" }),
  ).toBeDisabled();
  await page.waitForLoadState("networkidle");
  await expect(notice(page)).toHaveCount(0);
  expect(google).toEqual([]);
});

test("the city is asked some time after the cookie answer, never together", async ({
  page,
}) => {
  await watchGoogle(page);
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_done, fail) => {
      document.documentElement.dataset.locationAsked = "yes";
      fail?.({ code: 1, message: "Denied" } as GeolocationPositionError);
    };
  });
  await page.clock.install();
  await page.goto("/ru");
  const asked = () => page.locator("html").getAttribute("data-location-asked");
  await expect(notice(page)).toBeVisible();
  await page.clock.runFor(120_000);
  expect(await asked()).toBeNull();
  await page.getByRole("button", { name: "Принять", exact: true }).click();
  await expect(notice(page)).toHaveCount(0);
  await page.clock.runFor(15_000);
  expect(await asked()).toBeNull();
  await page.clock.runFor(6_000);
  await expect.poll(asked).toBe("yes");
});

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
  });
  test("the home screen card waits for the page after the answer", async ({
    page,
  }) => {
    await watchGoogle(page);
    await page.goto("/ru");
    await expect(notice(page)).toBeVisible();
    const card = page.locator("[data-install-banner]");
    await expect(card).toBeHidden();
    await page
      .getByRole("button", { name: "Только необходимые", exact: true })
      .click();
    await expect(notice(page)).toHaveCount(0);
    await expect(card).toBeHidden();
    await page.reload();
    await expect(card).toBeVisible();
  });
});
