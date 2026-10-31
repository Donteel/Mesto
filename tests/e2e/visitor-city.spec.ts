import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";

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
  await page.locator("summary[aria-label^='Ваш город']").click();
  await page.locator("#visitor-city").selectOption(code);
  await page.getByRole("button", { name: "Применить", exact: true }).click();
  await expect(
    page.locator("summary[aria-label^='Ваш город']"),
  ).toHaveAttribute("aria-label", code === "haifa" ? /Хайфа/ : /Тель/);
}

test("default Tel Aviv results include city, service cities, region and country, excluding other areas", async ({
  page,
}) => {
  await page.goto(`/ru?view=catalog&q=${token}`);
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
  await expect(page.locator("article.catalog-card")).toHaveCount(4);
  await expect(
    page.locator("article").filter({ hasText: `${token} Specialist 4` }),
  ).toHaveCount(0);
  await page.goto(`/ru?view=catalog&q=${token}&city=`);
  await expect(page.locator("article.catalog-card")).toHaveCount(5);
  await expect(
    page.locator("summary[aria-label^='Ваш город']"),
  ).toHaveAttribute("aria-label", /Тель/);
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
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator("summary[aria-label^='העיר שלכם']").click();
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
  await page.locator("#catalog-city").selectOption("haifa");
  await page.locator("form.catalog-filter button[type=submit]").click();
  await expect(page).toHaveURL(/city=haifa/);
  expect(
    (await context.cookies()).find((value) => value.name === "mesto-city")
      ?.value,
  ).toBe("haifa");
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
  await page.locator("form.catalog-filter button[type=submit]").click();
  await expect(page).toHaveURL(/#catalog$/);
  await page
    .getByRole("link", { name: "Сбросить фильтры", exact: true })
    .click();
  await expect(page).toHaveURL(/\/ru\?view=catalog#catalog$/);
});

test("geolocation is requested only on click and resolves locally after permission", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 32.80375,
    longitude: 35.00928,
    accuracy: 20,
  });
  await page.addInitScript(() => {
    const original = navigator.geolocation.getCurrentPosition.bind(
      navigator.geolocation,
    );
    Object.defineProperty(window, "geoCalls", { value: { count: 0 } });
    navigator.geolocation.getCurrentPosition = (...args) => {
      (window as unknown as { geoCalls: { count: number } }).geoCalls.count++;
      return original(...args);
    };
  });
  const transmissions: string[] = [];
  page.on("request", (request) =>
    transmissions.push(request.url() + (request.postData() ?? "")),
  );
  await page.goto("/ru?view=catalog");
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { geoCalls: { count: number } }).geoCalls.count,
    ),
  ).toBe(0);
  await page.locator("summary[aria-label^='Ваш город']").click();
  await page
    .getByRole("button", { name: "Определить мой город", exact: true })
    .click();
  await expect(page.locator("#visitor-city")).toHaveValue("haifa");
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
  await expect(page.getByText(/Геолокация приблизительная/)).toBeVisible();
  await page.getByRole("button", { name: "Применить", exact: true }).click();
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
  expect(
    transmissions.some(
      (value) => value.includes("32.80375") || value.includes("35.00928"),
    ),
  ).toBe(false);
});

test("Afula remains selected when geolocation is closer to Dahi and alternatives need confirmation", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 32.62105,
    longitude: 35.34431,
    accuracy: 1500,
  });
  await context.addCookies([
    {
      name: "mesto-city",
      value: "il-7700",
      url: "http://127.0.0.1:3000",
      httpOnly: true,
    },
  ]);
  await page.goto("/ru?view=catalog");
  await page.locator("summary[aria-label^='Ваш город']").click();
  await page
    .getByRole("button", { name: "Определить мой город", exact: true })
    .click();
  await expect(
    page.locator("#visitor-nearby option[value='il-475']"),
  ).toHaveText("Дахи");
  await expect(
    page.locator("#visitor-nearby option[value='il-7700']"),
  ).toHaveText("Афула");
  await expect(page.locator("#visitor-city")).toHaveValue("il-7700");
  await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
  await page.locator("#visitor-nearby").selectOption("il-475");
  await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  expect(
    (await context.cookies()).find((value) => value.name === "mesto-city")
      ?.value,
  ).toBe("il-7700");
});

test("a guest can correct the nearby Dahi suggestion to Afula before saving", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 32.62105,
    longitude: 35.34431,
    accuracy: 1500,
  });
  await page.goto("/ru?view=catalog");
  await page.locator("summary[aria-label^='Ваш город']").click();
  await page
    .getByRole("button", { name: "Определить мой город", exact: true })
    .click();
  await expect(page.locator("#visitor-nearby")).toHaveValue("il-475");
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
  await page.locator("#visitor-nearby").selectOption("il-7700");
  await page.getByRole("button", { name: "Применить", exact: true }).click();
  await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
  await page.reload();
  await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
});

test("denied or unsupported geolocation keeps a valid default city", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_success, fail) =>
      fail?.({ code: 1, message: "Denied" } as GeolocationPositionError);
  });
  await page.goto("/ru?view=catalog");
  await page.locator("summary[aria-label^='Ваш город']").click();
  await page
    .getByRole("button", { name: "Определить мой город", exact: true })
    .click();
  await expect(
    page.getByText(/Доступ к местоположению запрещён/),
  ).toBeVisible();
  await expect(page.locator("#visitor-city")).toHaveValue("tel-aviv");
  await expect(page.locator("#catalog-city")).toHaveValue("tel-aviv");
});

for (const [code, message] of [
  [2, "Браузер не смог получить местоположение"],
  [3, "Не удалось получить местоположение вовремя"],
] as const) {
  test(`geolocation error ${code} shows its actual reason and keeps the selected city`, async ({
    page,
  }) => {
    await page.addInitScript((errorCode) => {
      navigator.geolocation.getCurrentPosition = (_success, fail) =>
        fail?.({
          code: errorCode,
          message: "Local fixture",
        } as GeolocationPositionError);
    }, code);
    await page.goto("/ru?view=catalog");
    await page.locator("summary[aria-label^='Ваш город']").click();
    await page
      .getByRole("button", { name: "Определить мой город", exact: true })
      .click();
    await expect(page.getByText(message, { exact: false })).toBeVisible();
    await expect(page.locator("#visitor-city")).toHaveValue("tel-aviv");
  });
}

test("browser without geolocation offers a supported browser instead of a permission error", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "geolocation", { value: undefined }),
  );
  await page.goto("/ru?view=catalog");
  await page.locator("summary[aria-label^='Ваш город']").click();
  await page
    .getByRole("button", { name: "Определить мой город", exact: true })
    .click();
  await expect(
    page.getByText(/Этот браузер не поддерживает определение местоположения/),
  ).toBeVisible();
  await expect(page.locator("#visitor-city")).toHaveValue("tel-aviv");
});

test("city remains independent from specialist home city and survives logout", async ({
  page,
}) => {
  await page.goto("/ru/login");
  await page.locator("#email").fill(`${token}-4@mesto.test`);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await expect(
    page.locator("summary[aria-label^='Ваш город']"),
  ).toHaveAttribute("aria-label", /Тель/);
  await chooseCity(page, "haifa");
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await page.getByRole("button", { name: "Выйти", exact: true }).click();
  await page.goto("/ru?view=catalog");
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
});
