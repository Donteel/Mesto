import { chooseSearchOption } from "./search-select-helpers";
import { openCatalogFilters } from "./catalog-helpers";
import { signOutFromMenu, switchSiteLanguage } from "./header-helpers";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

const token = "visitor-" + randomUUID().slice(0, 8);
const password = "Local-Visitor-City-123!";
const ids: string[] = [];
let admin: ReturnType<typeof createClient<Database>>;
test.beforeAll(async () => {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
    throw new Error("Visitor tests only accept local Supabase");
  admin = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const fixtures: [
    number,
    string,
    {
      service_city_codes?: string[];
      service_region_codes?: string[];
      service_country?: boolean;
    },
  ][] = [
    [0, "tel-aviv", {}],
    [1, "haifa", { service_city_codes: ["tel-aviv"] }],
    [2, "jerusalem", { service_region_codes: ["tel-aviv"] }],
    [3, "haifa", { service_country: true }],
    [4, "haifa", {}],
  ];
  for (const [index, city, extra] of fixtures) {
    const email = `${token}-${index}@mesto.test`;
    const made = await admin.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email,
      password,
      email_confirm: true,
    });
    if (!made.data.user) throw new Error("Cannot create local city fixture");
    ids.push(made.data.user.id);
    const profile = {
      slug: `${token}-${index}`,
      display_name: `${token} Specialist ${index}`,
      description: "Local service area test",
      city_code: city,
      category_code: "beauty",
      theme_color: "#245C46",
      ...extra,
      service_city_codes: [
        ...new Set([city, ...(extra.service_city_codes ?? [])]),
      ],
    };
    const draft = await admin
      .from("profiles")
      .insert({ ...profile, owner_id: made.data.user.id });
    expect(draft.error).toBeNull();
    expect(
      (await admin.from("published_profiles").insert(profile)).error,
    ).toBeNull();
  }
});
test.afterAll(async () => {
  for (const id of ids)
    expect((await admin.auth.admin.deleteUser(id)).error).toBeNull();
});

async function chooseCity(page: Page, code: string) {
  await page.locator("[data-visitor-city-toggle]").click();
  await chooseSearchOption(
    page,
    "visitor-city",
    code === "haifa" ? "Хайфа" : "Тель-Авив",
    code === "haifa" ? "Хайфа" : "Тель-Авив — Яффо",
  );
  await page.getByRole("button", { name: "Применить", exact: true }).click();
  await expect(page.locator("[data-visitor-city-toggle]")).toHaveAttribute(
    "aria-label",
    code === "haifa" ? /Хайфа/ : /Тель/,
  );
}

test("default Tel Aviv results include city, service cities, region and country, excluding other areas", async ({
  page,
}) => {
  await page.goto("/ru?view=catalog");
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
  await page.goto(`/ru?view=catalog&q=${token}&city=tel-aviv`);
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
  await expect(page.locator("article.catalog-card")).toHaveCount(4);
  await expect(
    page.locator("article").filter({ hasText: `${token} Specialist 4` }),
  ).toHaveCount(0);
  // One more master works elsewhere: the button leads to the whole country.
  await page
    .getByRole("link", { name: "Искать по всему Израилю (5)", exact: true })
    .click();
  await expect(page).toHaveURL(/city=&/);
  await expect(page.locator("article.catalog-card")).toHaveCount(5);
  await expect(page.locator("[data-visitor-city-toggle]")).toHaveAttribute(
    "aria-label",
    /Тель/,
  );
  await openCatalogFilters(page);
  await page
    .getByRole("link", { name: "Сбросить фильтры", exact: true })
    .click();
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
});

test("manual city persists for guests across reload, language and filter reset", async ({
  page,
  context,
}) => {
  await page.goto(`/ru?view=catalog&q=${token}&category=beauty&page=2`);
  await chooseCity(page, "haifa");
  await expect(page).toHaveURL(/city=haifa/);
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  expect(new URL(page.url()).searchParams.get("q")).toBe(token);
  await expect(page.locator("article.catalog-card")).toHaveCount(3);
  const cookie = (await context.cookies()).find(
    (value) => value.name === "mesto-city",
  );
  expect(cookie?.value).toBe("haifa");
  expect(cookie?.httpOnly).toBe(true);
  await page.goto("/ru?view=catalog");
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
  await switchSiteLanguage(page, "עברית");
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator("[data-visitor-city-toggle]").click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "סגירה", exact: true }).click();
});

test("catalog city selection updates the saved visitor city", async ({
  page,
  context,
}) => {
  await page.goto(`/ru?view=catalog&q=${token}`);
  await openCatalogFilters(page);
  await chooseSearchOption(page, "catalog-city", "Хайфа", "Хайфа");
  await page.locator("form.catalog-filter button[type=submit]").click();
  await expect(page).toHaveURL(/city=haifa/);
  expect(
    (await context.cookies()).find((value) => value.name === "mesto-city")
      ?.value,
  ).toBe("haifa");
  await openCatalogFilters(page);
  await page
    .getByRole("link", { name: "Сбросить фильтры", exact: true })
    .click();
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
});

test("repeated city changes and filter reset keep a single catalog anchor", async ({
  page,
}) => {
  await page.goto("/ru?view=catalog#catalog");
  await chooseCity(page, "haifa");
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
  await chooseCity(page, "tel-aviv");
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
  await openCatalogFilters(page);
  await page.locator("form.catalog-filter button[type=submit]").click();
  await expect(page).toHaveURL(/#catalog$/);
  await openCatalogFilters(page);
  await page
    .getByRole("link", { name: "Сбросить фильтры", exact: true })
    .click();
  await expect(page).toHaveURL(/\/ru\?view=catalog#catalog$/);
});

test("first visit automatically proposes a city and saves after confirmation", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 32.80375,
    longitude: 35.00928,
    accuracy: 20,
  });
  const transmissions: string[] = [];
  page.on("request", (request) =>
    transmissions.push(request.url() + (request.postData() ?? "")),
  );
  await page.goto("/ru?view=catalog");
  const dialog = page.getByRole("dialog", { name: "Это ваш город?" });
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await expect(dialog).toContainText("Хайфа");
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
  await page
    .getByRole("button", { name: "Да, всё верно", exact: true })
    .click();
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
  await page.reload();
  await expect(page.locator("[data-visitor-city-toggle]")).toHaveAttribute(
    "aria-label",
    /Хайфа/,
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    transmissions.some(
      (value) => value.includes("32.80375") || value.includes("35.00928"),
    ),
  ).toBe(false);
});

test("a guest can reject Dahi and choose Afula", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 32.62105,
    longitude: 35.34431,
    accuracy: 1500,
  });
  await page.goto("/ru?view=catalog");
  await expect(
    page.getByRole("dialog", { name: "Это ваш город?" }),
  ).toContainText("Дахи", { timeout: 15_000 });
  await page
    .getByRole("button", { name: "Нет, изменить", exact: true })
    .click();
  await chooseSearchOption(page, "visitor-city", "Афула", "Афула");
  await page.getByRole("button", { name: "Применить", exact: true }).click();
  await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
  await page.reload();
  await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const code of [1, 2, 3, 0]) {
  test(
    "geolocation failure " + code + " automatically saves Tel Aviv",
    async ({ page, context }) => {
      await page.addInitScript((errorCode) => {
        if (!errorCode)
          Object.defineProperty(navigator, "geolocation", { value: undefined });
        else
          navigator.geolocation.getCurrentPosition = (_success, fail) =>
            fail?.({
              code: errorCode,
              message: "Local fixture",
            } as GeolocationPositionError);
      }, code);
      await page.goto("/ru?view=catalog");
      await expect
        .poll(
          async () =>
            (await context.cookies()).find(
              (cookie) => cookie.name === "mesto-city",
            )?.value,
          { timeout: 15_000 },
        )
        .toBe("tel-aviv");
      await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await chooseCity(page, "haifa");
      await expect(page.locator("#catalog-city")).toHaveValue("haifa");
    },
  );
}

test("saved city skips automatic geolocation", async ({ page, context }) => {
  await context.addCookies([
    {
      name: "mesto-city",
      value: "il-7700",
      url: "http://127.0.0.1:3000",
      httpOnly: true,
    },
  ]);
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = () => {
      document.documentElement.dataset.unexpectedGeo = "yes";
    };
  });
  await page.goto("/ru?view=catalog");
  await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
  await page.locator("[data-visitor-city-toggle]").click();
  await expect(page.locator("#visitor-city")).toHaveValue("il-7700");
  expect(
    await page.locator("html").getAttribute("data-unexpected-geo"),
  ).toBeNull();
});

test("city remains independent from specialist home city and survives logout", async ({
  page,
}) => {
  await page.goto("/ru/login");
  await page.locator("#email").fill(`${token}-4@mesto.test`);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await expect(page.locator("[data-visitor-city-toggle]")).toHaveAttribute(
    "aria-label",
    /Тель/,
  );
  await chooseCity(page, "haifa");
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await signOutFromMenu(page);
  await expect(page).toHaveURL(/\/ru\/login$/);
  await page.goto("/ru?view=catalog");
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
});

test("city dialog traps keyboard focus, closes on Escape and returns focus to its trigger", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "mesto-city",
      value: "tel-aviv",
      url: "http://127.0.0.1:3000",
      httpOnly: true,
    },
  ]);
  await page.goto("/ru?view=catalog");
  const trigger = page.locator("[data-visitor-city-toggle]");
  const dialog = page.getByRole("dialog", {
    name: "Выберите город",
    exact: true,
  });
  // A key press before hydration does nothing; repeat until React handles it.
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await trigger.focus();
      await trigger.press("Enter");
    }
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(dialog).toBeFocused();
  for (let index = 0; index < 8; index++) {
    await page.keyboard.press("Tab");
    // Past the last control, focus lands for a moment on the dialog's own
    // focus guard (a sibling of the popup) before it wraps to the first one.
    await expect
      .poll(() =>
        dialog.evaluate((element) => element.contains(document.activeElement)),
      )
      .toBe(true);
  }
  expect(
    await dialog.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    ),
  ).toBe("0s");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("reduced motion keeps the city dialog still and available on mobile", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "mesto-city",
      value: "tel-aviv",
      url: "http://127.0.0.1:3000",
      httpOnly: true,
    },
  ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/he?view=catalog");
  await page.locator("[data-visitor-city-toggle]").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(
    await dialog.evaluate((element) => getComputedStyle(element).transform),
  ).toBe("none");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "סגירה", exact: true }),
  ).toBeInViewport();
});

test("background default preserves a saved city and rejects cross-site changes", async ({
  context,
}) => {
  await context.addCookies([
    {
      name: "mesto-city",
      value: "il-7700",
      url: "http://127.0.0.1:3000",
      httpOnly: true,
    },
  ]);
  const response = await context.request.post("/api/visitor-city/default");
  expect(response.status()).toBe(204);
  expect(
    (await context.cookies()).find((cookie) => cookie.name === "mesto-city")
      ?.value,
  ).toBe("il-7700");
  const blocked = await context.request.post("/api/visitor-city/default", {
    headers: { origin: "https://example.org", "sec-fetch-site": "cross-site" },
  });
  expect(blocked.status()).toBe(403);
});

for (const entry of ["header", "catalog"] as const) {
  test(
    "manual choice from " +
      entry +
      " remains available while a background default is pending",
    async ({ page, context }) => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let started = false;
      await page.addInitScript(() => {
        navigator.geolocation.getCurrentPosition = (_success, fail) =>
          fail?.({ code: 1, message: "Denied" } as GeolocationPositionError);
      });
      await page.route("**/api/visitor-city/default", async (route) => {
        started = true;
        await gate;
        await route.continue().catch(() => {});
      });
      try {
        await page.goto("/ru?view=catalog");
        await expect.poll(() => started, { timeout: 15_000 }).toBe(true);
        if (entry === "header") {
          await page.locator("[data-visitor-city-toggle]").click();
          await chooseSearchOption(page, "visitor-city", "Афула", "Афула");
          await page
            .getByRole("button", { name: "Применить", exact: true })
            .click();
        } else {
          await openCatalogFilters(page);
          await chooseSearchOption(page, "catalog-city", "Афула", "Афула");
          await page.locator("form.catalog-filter button[type=submit]").click();
          await expect(page).toHaveURL(/city=il-7700/);
        }
        await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
      } finally {
        release();
      }
      await page.reload();
      await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
      expect(
        (await context.cookies()).find((cookie) => cookie.name === "mesto-city")
          ?.value,
      ).toBe("il-7700");
    },
  );
}
