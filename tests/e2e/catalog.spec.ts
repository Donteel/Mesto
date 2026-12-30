import {
  chooseSearchOption,
  openSearchSelect,
  searchFor,
} from "./search-select-helpers";
import { openCatalogFilters } from "./catalog-helpers";
import { switchSiteLanguage } from "./header-helpers";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const token = `catalog-${randomUUID().slice(0, 8)}`;
const ids: string[] = [];
let admin: SupabaseClient<Database>;
let anon: SupabaseClient<Database>;

test("category search supports aliases, keyboard, RTL and preserves catalog filters", async ({
  page,
}) => {
  for (const locale of ["ru", "he"]) {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/${locale}?view=catalog`);
    await openCatalogFilters(page);
    const search = await openSearchSelect(page, "catalog-category");
    await searchFor(page, search, "тату мастер");
    await search.press("Enter");
    await expect(page.locator("#catalog-category")).toHaveValue("tattoo");
    await search.fill("no-such-category-zzzz");
    await expect(page.getByRole("listbox")).toContainText(
      locale === "ru" ? "Категории не найдены" : "לא נמצאו תחומים",
    );
    await expect(page.locator("#catalog-category")).toHaveValue("tattoo");
    await search.press("Escape");
    await expect(page.getByRole("listbox")).toBeHidden();
    await search.fill("הסרת קעקועים");
    await page.getByRole("listbox").getByRole("option").click();
    await expect(page.locator("#catalog-category")).toHaveValue(
      "tattoo-removal",
    );
    await page.locator("form.catalog-filter button[type=submit]").click();
    await expect(page).toHaveURL(/category=tattoo-removal/);
    await page.reload();
    await openCatalogFilters(page);
    await expect(page.locator("#catalog-category")).toHaveValue(
      "tattoo-removal",
    );
    await searchFor(
      page,
      await openSearchSelect(page, "catalog-category"),
      "мануальный терапевт",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .locator('[data-search-select="catalog-category"]')
      .getByRole("combobox")
      .press("Enter");
    await expect(page.locator("#catalog-category")).toHaveValue(
      "manual-therapy",
    );
    await page.locator("form.catalog-filter").getByRole("link").click();
    await expect(page.locator("#catalog-category")).toHaveValue("");
  }
});

test("profile category search saves the selected reference and restores it on reload", async ({
  page,
}) => {
  const email = `category-search-${token}@mesto.test`;
  const user = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password: "Local-Catalog-123!",
    email_confirm: true,
  });
  if (!user.data.user)
    throw new Error("Unable to create local category fixture");
  ids.push(user.data.user.id);
  // Skip the setup wizard (profile-setup.spec.ts) and open the settings editor.
  expect(
    (
      await admin.from("profiles").insert({
        owner_id: user.data.user.id,
        slug: `category-search-${token}`,
        display_name: "Local category search test",
      })
    ).error,
  ).toBeNull();
  await page.goto("/ru/login?intent=specialist");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("Local-Catalog-123!");
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard/);
  await page.goto("/ru/dashboard/profile");
  await page
    .getByRole("navigation", { name: "Разделы настроек профиля" })
    .getByRole("link", { name: "Работы и услуги", exact: true })
    .click();
  await expect(page.locator("#categoryCode")).toBeEnabled();
  await chooseSearchOption(
    page,
    "categoryCode",
    "сведение тату",
    "Удаление татуировок",
  );
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByText("Изменения сохранены. Профиль пока виден только вам.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("#categoryCode")).toHaveValue("tattoo-removal");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/he/dashboard/profile#catalog");
  const profileSearch = await openSearchSelect(page, "categoryCode");
  await searchFor(page, profileSearch, "мануальный терапевт");
  await profileSearch.press("Enter");
  await expect(page.locator("#categoryCode")).toHaveValue("manual-therapy");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator("button[type=submit]:visible").click();
  await expect(
    page.getByText("השינויים נשמרו. הפרופיל גלוי כרגע רק לכם.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("#categoryCode")).toHaveValue("manual-therapy");
});
test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")
  )
    throw new Error("Catalog tests require local Supabase");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  admin = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    options,
  );
  anon = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  for (let i = 0; i < 15; i++) {
    const user = await admin.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email: `${token}-${i}@mesto.test`,
      password: "Local-Catalog-123!",
      email_confirm: true,
    });
    if (!user.data.user) throw new Error("Unable to create catalog fixture");
    ids.push(user.data.user.id);
    const row = {
      slug: `${token}-${String(i).padStart(2, "0")}`,
      // The last one stays a draft. It has a word of its own: a number could
      // also occur inside the random token.
      display_name: `${token} Мастер ${i === 14 ? "Черновик" : i}`,
      description:
        i === 0 ? "שירות בעברית 100% _literal" : "Ремонт и обслуживание",
      service_city_codes: [i === 0 ? "haifa" : "tel-aviv"],
      category_code: "beauty",
      theme_color: "#245C46",
    };
    if (
      (
        await admin
          .from("profiles")
          .insert({ ...row, owner_id: user.data.user.id })
      ).error
    )
      throw new Error("Unable to insert draft fixture");
    if (
      i < 14 &&
      (
        await admin
          .from("published_profiles")
          .insert({ ...row, published_at: "2026-01-01T00:00:00Z" })
      ).error
    )
      throw new Error("Unable to publish catalog fixture");
  }
});
test.afterAll(async () => {
  for (const id of ids)
    if ((await admin.auth.admin.deleteUser(id)).error)
      throw new Error("Unable to remove catalog fixture");
});

test("city search picks exact names and offers clickable and keyboard suggestions", async ({
  page,
}) => {
  await page.goto(`/ru?q=${token}&city=`);
  await openCatalogFilters(page);
  let search = await openSearchSelect(page, "catalog-city");
  // Typing only filters suggestions; a click or Enter picks one.
  await search.fill("Хайфа");
  await expect(page.locator("#catalog-city")).toHaveValue("");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: "Хайфа", exact: true })
    .click();
  await expect(page.locator("#catalog-city")).toHaveValue("haifa");
  await page
    .getByRole("button", { name: "Найти специалиста", exact: true })
    .click();
  await expect(page).toHaveURL(/city=haifa/);
  await expect(page.locator("article")).toHaveCount(1);
  await openCatalogFilters(page);
  search = await openSearchSelect(page, "catalog-city");
  await search.fill("Нага");
  await page
    .getByRole("listbox")
    .screenshot({ path: test.info().outputPath("city-suggestions.png") });
  await page
    .getByRole("listbox")
    .getByRole("option", { name: "Нагария", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Найти специалиста", exact: true })
    .click();
  await expect(page).toHaveURL(/city=il-9100/);
  // Enter takes the first suggestion: the zone comes before the city.
  await openCatalogFilters(page);
  search = await openSearchSelect(page, "catalog-city");
  await search.fill("חיפה");
  await expect(
    page.getByRole("listbox").getByRole("option").first(),
  ).toHaveText("Хайфа и окрестности");
  await search.press("Enter");
  await expect(page.locator("#catalog-city")).toHaveValue("zone-haifa");
  // Clearing the text keeps the choice; the clear button resets it.
  await search.fill("");
  await expect(page.locator("#catalog-city")).toHaveValue("zone-haifa");
  await page
    .locator('[data-search-select="catalog-city"]')
    .getByRole("button", { name: "Очистить" })
    .click();
  await expect(page.locator("#catalog-city")).toHaveValue("");
});

test("catalog searches snapshots, combines filters and paginates without duplicate cards", async ({
  page,
}) => {
  // This scenario deliberately tests nationwide pagination, not the visitor default.
  await page.goto(`/ru?q=${token}&city=`);
  const categoryCount = await anon
    .from("categories")
    .select("code", { count: "exact", head: true })
    .eq("active", true);
  expect(categoryCount.error).toBeNull();
  expect(categoryCount.count).toBeGreaterThanOrEqual(230);

  await expect(page.getByRole("status")).toContainText("14");
  await expect(page.locator("article")).toHaveCount(12);
  const first = await page
    .locator("article h3 a")
    .evaluateAll((rows) => rows.map((r) => r.getAttribute("href")));
  await page.getByRole("link", { name: "Далее", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(2);
  const second = await page
    .locator("article h3 a")
    .evaluateAll((rows) => rows.map((r) => r.getAttribute("href")));
  expect(second.some((href) => first.includes(href))).toBe(false);
  await openCatalogFilters(page);
  await openSearchSelect(page, "catalog-category");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(
    categoryCount.count!,
  );
  await expect(
    page.getByRole("option", { name: "Юридические услуги", exact: true }),
  ).toBeVisible();
  await chooseSearchOption(page, "catalog-city", "Хайфа", "Хайфа");
  await chooseSearchOption(
    page,
    "catalog-category",
    "Красота",
    "Красота и уход",
  );
  await page.getByRole("button", { name: "Найти специалиста" }).click();
  await expect(page.locator("article")).toHaveCount(1);
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  await page.locator("#intro-q").fill("שירות בעברית");
  await page.locator(".intro-search button[type=submit]").click();
  // Wait for the search navigation; the previous results also have one card.
  await page.waitForURL((url) => url.searchParams.get("q") === "שירות בעברית");
  await expect(page.locator("article")).toHaveCount(1);
  await page.locator("#intro-q").fill("100% _literal");
  await page.locator(".intro-search button[type=submit]").click();
  // Wait for the search navigation; the previous results also have one card.
  await page.waitForURL((url) => url.searchParams.get("q") === "100% _literal");
  await expect(page.locator("article")).toHaveCount(1);
  const wildcard = await anon.rpc("search_catalog", { search_text: "%" });
  expect(wildcard.error).toBeNull();
  expect(wildcard.data?.filter((r) => r.slug.startsWith(token))).toHaveLength(
    1,
  );
  const hidden = await anon.rpc("search_catalog", {
    search_text: `${token} Мастер Черновик`,
  });
  expect(hidden.data).toHaveLength(0);
  await admin.from("published_profiles").delete().eq("slug", `${token}-00`);
  await page.reload();
  // With a city selected, the empty state names that city.
  await expect(
    page.getByRole("heading", {
      name: "В городе «Хайфа» специалисты по вашему запросу не найдены",
    }),
  ).toBeVisible();
});

test("empty and invalid queries, reset and mobile Hebrew preserve URL state", async ({
  page,
}) => {
  await page.goto("/ru?page=0&q=a&q=b");
  await expect(
    page.getByRole("alert").filter({ hasText: "Проверьте параметры" }),
  ).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);
  await page.getByRole("link", { name: "Сбросить фильтры" }).click();
  await expect(page).toHaveURL(/\/ru\?view=catalog#catalog$/);
  await page.goto(`/ru?q=${token}&city=tel-aviv&category=beauty&page=2`);
  await switchSiteLanguage(page, "עברית");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await openCatalogFilters(page);
  await openSearchSelect(page, "catalog-category");
  await expect(
    page.getByRole("option", { name: "שירותים משפטיים", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  expect(new URL(page.url()).searchParams.get("q")).toBe(token);
  expect(new URL(page.url()).searchParams.get("page")).toBe("2");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("article")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto(`/ru?q=${token}&page=10000`);
  await expect(
    page.getByRole("heading", { name: "Специалисты не найдены" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Назад", exact: true }),
  ).toBeVisible();
});

test("a city typed into the text search finds masters of its whole zone", async ({
  page,
}) => {
  const user = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email: `${token}-north@mesto.test`,
    password: "Local-Catalog-123!",
    email_confirm: true,
  });
  if (!user.data.user) throw new Error("Unable to create zone fixture");
  ids.push(user.data.user.id);
  const row = {
    slug: `${token}-north`,
    display_name: `${token} Север`,
    description: "Работаю по всему северу",
    service_region_codes: ["north", "center"],
    category_code: "beauty",
    theme_color: "#245C46",
  };
  expect(
    (
      await admin
        .from("profiles")
        .insert({ ...row, owner_id: user.data.user.id })
    ).error,
  ).toBeNull();
  expect(
    (
      await admin
        .from("published_profiles")
        .insert({ ...row, published_at: "2026-01-02T00:00:00Z" })
    ).error,
  ).toBeNull();
  // Afula is not named anywhere in the profile: only its zone (North) is.
  // «красота» is only in the category name (Красота и уход).
  for (const [locale, typed] of [
    ["ru", `${token} красота в Афуле`],
    ["he", `${token} בעפולה`],
  ]) {
    await page.goto(`/${locale}?view=catalog&city=`);
    await page.locator("#intro-q").fill(typed);
    await page.locator(".intro-search button[type=submit]").click();
    await page.waitForURL((url) => url.searchParams.get("q") === typed);
    await expect(page.locator("article")).toHaveCount(1);
    await expect(page.locator("article")).toContainText(`${token} Север`);
    await openCatalogFilters(page);
    await expect(page.locator("#catalog-city")).toHaveValue("il-7700");
  }
  await admin.from("published_profiles").delete().eq("slug", row.slug);
});

test("a text search without a city covers the country, reads descriptions and forgives a typo", async ({
  page,
}) => {
  // Letters only: words with digits are never corrected.
  const word = `Зюмбрик${[...token.slice(-4)]
    .map((c) => "абвгдежзиклмнопр"[parseInt(c, 16)])
    .join("")}`;
  const slug = `${token}-plumber`;
  const user = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email: `${slug}@mesto.test`,
    password: "Local-Catalog-123!",
    email_confirm: true,
  });
  if (!user.data.user) throw new Error("Unable to create search fixture");
  ids.push(user.data.user.id);
  const row = {
    slug,
    display_name: `Иван ${word}`,
    description: `Сантехник ${token}, стаж 10 лет`,
    service_city_codes: ["haifa"],
    category_code: "other",
    theme_color: "#245C46",
  };
  for (const made of [
    await admin
      .from("profiles")
      .insert({ ...row, owner_id: user.data.user.id }),
    await admin.from("published_profiles").insert(row),
  ])
    expect(made.error).toBeNull();
  const search = async (locale: string, typed: string) => {
    await page.goto(`/${locale}?view=catalog`);
    await page.locator("#intro-q").fill(typed);
    await page.locator(".intro-search button[type=submit]").click();
    await page.waitForURL((url) => url.searchParams.get("q") === typed);
  };
  const card = page.locator(`article a[href$="/p/${slug}"]`);
  for (const locale of ["ru", "he"]) {
    // The visitor's city stays Tel Aviv, the master works in Haifa only.
    await search(locale, `Ищу сантехника ${token}`);
    await expect(card).toHaveCount(1);
    await expect(page.locator("#catalog-city")).toHaveValue("");
    await search(locale, word.replace("мбр", "мр"));
    await expect(card).toHaveCount(1);
    await expect(page.locator(".catalog-status")).toContainText(
      word.toLowerCase(),
    );
  }
  // Nobody in Eilat: the button offers the whole country.
  await page.goto(`/ru?view=catalog&q=сантехник ${token}&city=il-2600`);
  await expect(card).toHaveCount(0);
  await page
    .getByRole("link", { name: "Искать по всему Израилю (1)", exact: true })
    .click();
  await expect(card).toHaveCount(1);
  await admin.from("published_profiles").delete().eq("slug", slug);
});
