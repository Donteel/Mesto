import { chooseSearchOption, addServiceCity } from "./search-select-helpers";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const origin = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:54321";
const slug = `published-${randomUUID().slice(0, 8)}`;
const email = `${slug}@mesto.test`;
const moderatorEmail = `moderator-${slug}@mesto.test`;
const password = "Local-Publication-123!";
let admin: SupabaseClient<Database>;
let owner: SupabaseClient<Database>;
let moderator: SupabaseClient<Database>;
let userId: string;
let moderatorId: string;

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SITE_URL !== origin ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    !process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")
  )
    throw new Error(
      "Publication tests only accept local Supabase with upload access",
    );
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  admin = createClient<Database>(api, process.env.SUPABASE_SECRET_KEY, options);
  const a = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  const b = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email: moderatorEmail,
    password,
    email_confirm: true,
  });
  if (!a.data.user || !b.data.user)
    throw new Error("Unable to create publication fixtures");
  userId = a.data.user.id;
  moderatorId = b.data.user.id;
  owner = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  moderator = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  if (
    (await owner.auth.signInWithPassword({ email, password })).error ||
    (
      await moderator.auth.signInWithPassword({
        email: moderatorEmail,
        password,
      })
    ).error
  )
    throw new Error("Unable to sign in publication fixtures");
  // Skip the setup wizard (profile-setup.spec.ts) and open the settings editor.
  if ((await owner.from("profiles").insert({ slug: `${slug}-draft` })).error)
    throw new Error("Unable to create the publication draft");
});

async function openSection(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Разделы настроек профиля" })
    .getByRole("link", { name, exact: true })
    .click();
  await expect(page.locator("#settings-heading")).toHaveText(name);
}

async function saveSection(page: Page, published = false) {
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByText(
      published
        ? "Изменения сохранены и видны посетителям."
        : "Изменения сохранены. Профиль пока виден только вам.",
      { exact: true },
    ),
  ).toBeVisible();
}

test.afterAll(async () => {
  if (!admin) return;
  if (owner && userId) await owner.rpc("unpublish_profile");
  if (userId) {
    const p = await admin
      .from("profiles")
      .select("id")
      .eq("owner_id", userId)
      .maybeSingle();
    if (p.data) {
      const files = await admin
        .from("profile_assets")
        .select("object_path")
        .eq("profile_id", p.data.id);
      if (files.data?.length)
        await admin.storage
          .from("profile-images")
          .remove(files.data.map((row) => row.object_path));
    }
  }
  for (const id of [userId, moderatorId].filter(Boolean))
    if ((await admin.auth.admin.deleteUser(id)).error)
      throw new Error("Unable to remove publication fixtures");
});

async function edit(page: Page) {
  await page.goto("/ru/login?intent=specialist");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator('.auth-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/ru\/dashboard\/profile$/);
  await page.goto("/ru/dashboard/profile");
  await expect(page.locator("#slug")).toBeEnabled();
}

test("publication validates completeness, returns correct SEO and publishes saved sections", async ({
  page,
  context,
  request,
}) => {
  expect((await request.get(`/ru/p/${slug}`)).status()).toBe(404);
  await edit(page);
  const publication = page.getByRole("region", {
    name: "Видимость профиля",
    exact: true,
  });
  await page
    .getByLabel("Короткий адрес профиля в Mesto", { exact: true })
    .fill(slug);
  await page
    .getByLabel("Имя или название", { exact: true })
    .fill("Публичное имя · עסק");
  // Unsaved section changes block publication.
  await expect(
    publication.getByRole("button", {
      name: "Сделать профиль видимым",
      exact: true,
    }),
  ).toBeDisabled();
  await saveSection(page);
  // The saved profile still lacks the rest: the panel names each gap and
  // keeps publication off until they are saved.
  await expect(
    publication.getByRole("button", {
      name: "Сделать профиль видимым",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    publication.getByText(/Чтобы сделать профиль видимым, заполните/),
  ).toBeVisible();
  for (const gap of [
    "описание в разделе «Основное»",
    "категорию в разделе «Работы и услуги»",
    "территорию работы в разделе «Контакты и территория»",
  ])
    await expect(
      publication.getByRole("link", { name: gap, exact: true }),
    ).toBeVisible();
  await expect(publication.getByRole("link", { name: /^имя/ })).toHaveCount(0);
  expect((await request.get(`/ru/p/${slug}`)).status()).toBe(404);
  await page
    .getByLabel("О себе на русском", { exact: true })
    .fill("Опубликованное описание услуг");
  await saveSection(page);
  await openSection(page, "Контакты и территория");
  await addServiceCity(page, "Хайфа");
  await page.getByLabel("Телефон", { exact: true }).fill("0501234567");
  await page.getByLabel("WhatsApp", { exact: true }).fill("0501234567");
  await saveSection(page);
  await openSection(page, "Работы и услуги");
  await chooseSearchOption(
    page,
    "categoryCode",
    "Ремонт и помощь",
    "Ремонт и помощь по дому",
  );
  await saveSection(page);
  await expect(
    publication.getByRole("button", {
      name: "Сделать профиль видимым",
      exact: true,
    }),
  ).toBeEnabled();
  await publication
    .getByRole("button", { name: "Сделать профиль видимым", exact: true })
    .click();
  await expect(
    publication.getByRole("link", { name: "Посмотреть профиль" }),
  ).toBeVisible();
  await expect(page.locator("#slug")).not.toHaveAttribute("readonly");
  const response = await request.get(`/ru/p/${slug}`);
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain("Публичное имя");
  expect(html).not.toContain(email);
  expect(html).not.toContain(userId);
  expect(html).toContain(`${origin}/ru/p/${slug}`);
  expect(html).toContain(`${origin}/he/p/${slug}`);
  const preview = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  expect(preview).toContain(`/api/og/profile/${slug}?locale=ru&amp;v=`);
  const previewUrl = new URL(preview!.replaceAll("&amp;", "&"));
  expect(
    (await request.get(previewUrl.pathname + previewUrl.search)).headers()[
      "content-type"
    ],
  ).toContain("image/jpeg");
  expect(
    (await request.get("/og/home-ru.jpg")).headers()["content-type"],
  ).toContain("image/jpeg");
  const register = await (await request.get("/ru/register")).text();
  expect(register).toContain("/og/join-ru.jpg");
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    `/ru/p/${slug}`,
  );
  const stale = await context.newPage();
  await stale.goto("/ru/dashboard/profile");
  await openSection(page, "Основное");
  await page
    .getByLabel("Имя или название", { exact: true })
    .fill("Новое опубликованное имя");
  await page
    .getByLabel("О себе на русском", { exact: true })
    .fill("Новый текст виден после сохранения");
  expect(await (await request.get(`/ru/p/${slug}`)).text()).toContain(
    "Опубликованное описание услуг",
  );
  // Saving a section of a visible profile publishes it immediately.
  await saveSection(page, true);
  expect(await (await request.get(`/ru/p/${slug}`)).text()).toContain(
    "Новый текст виден после сохранения",
  );
  await stale
    .getByLabel("О себе на русском", { exact: true })
    .fill("Устаревшая вкладка");
  await stale.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    stale.getByText(/Профиль изменился в другой вкладке/),
  ).toBeVisible();
  await stale.close();
  expect(await (await request.get(`/ru/p/${slug}`)).text()).not.toContain(
    "Устаревшая вкладка",
  );
});

test("public images follow the snapshot, metadata has stable URLs and unpublish returns 404", async ({
  page,
  browser,
  request,
}) => {
  await edit(page);
  const publication = page.getByRole("region", {
    name: "Видимость профиля",
    exact: true,
  });
  const jpeg = await sharp({
    create: { width: 1600, height: 900, channels: 3, background: "#245C46" },
  })
    .jpeg()
    .toBuffer();
  const upload = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/images") &&
      response.request().method() === "POST",
  );
  await page
    .getByLabel("Обложка", { exact: true })
    .setInputFiles({ name: "cover.jpg", mimeType: "image/jpeg", buffer: jpeg });
  await page
    .getByRole("dialog", { name: "Настроить обложку" })
    .getByRole("button", { name: "Сохранить обложку", exact: true })
    .click();
  expect((await upload).status()).toBe(200);
  const profile = (
    await owner.from("profiles").select("cover_asset_id").single()
  ).data!;
  if (!profile.cover_asset_id) throw new Error("Cover fixture missing");
  const imagePath = `/api/public-images/${profile.cover_asset_id}`;
  // On a visible page a new image goes live by itself.
  await expect
    .poll(async () => (await request.get(imagePath)).status())
    .toBe(200);
  const image = await request.get(imagePath);
  expect(image.status()).toBe(200);
  expect(image.headers()["cache-control"]).toBe("public, max-age=300");
  const etag = image.headers()["etag"];
  expect(etag).toBe(`"${profile.cover_asset_id}"`);
  const revalidated = await request.get(imagePath, {
    headers: { "If-None-Match": etag },
  });
  expect(revalidated.status()).toBe(304);
  expect(image.headers()["content-type"]).toBe("image/webp");
  let cardPath = "";
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
  });
  try {
    const publicPage = await mobile.newPage();
    await publicPage.goto(`/he/p/${slug}`);
    await expect(publicPage.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(publicPage.getByRole("heading", { level: 1 })).toHaveText(
      "Новое опубликованное имя",
    );
    await expect(publicPage.locator('a[href^="tel:"]')).toHaveAttribute(
      "href",
      "tel:+972501234567",
    );
    await expect(
      publicPage.locator('a[data-profile-contact][href^="https://wa.me/"]'),
    ).toHaveAttribute("href", /^https:\/\/wa\.me\/972501234567\?text=/);
    // Link previews use the generated profile card, not the raw cover.
    const ogImage = await publicPage
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    expect(ogImage).toMatch(/\?locale=he&v=[0-9a-f]{12}$/);
    const card = new URL(ogImage!);
    expect(card.origin + card.pathname).toBe(
      `${origin}/api/og/profile/${slug}`,
    );
    cardPath = card.pathname + card.search;
    const rendered = await request.get(cardPath);
    expect(rendered.status()).toBe(200);
    expect(rendered.headers()["content-type"]).toContain("image/jpeg");
    await expect(publicPage.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${origin}/he/p/${slug}`,
    );
    // The install card does not stick to the cover.
    const install = await publicPage
      .locator("[data-install-banner]")
      .boundingBox();
    const cover = await publicPage.locator(".profile-cover").boundingBox();
    expect(cover!.y - install!.y - install!.height).toBeGreaterThanOrEqual(16);
    expect(
      await publicPage.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await mobile.close();
  }
  await publication.getByRole("button", { name: "Скрыть профиль" }).click();
  // The confirmation is a toast outside the publication panel.
  await expect(
    page.getByText(
      "Профиль скрыт от посетителей. Все данные и работы сохранены.",
    ),
  ).toBeVisible();
  expect(
    (
      await request.get(`/ru/p/${slug}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
      })
    ).status(),
  ).toBe(404);
  expect(
    (
      await request.get(`/he/p/${slug}`, {
        headers: { "User-Agent": "Twitterbot" },
      })
    ).status(),
  ).toBe(404);
  expect((await request.get(imagePath)).status()).toBe(404);
  expect((await request.get(cardPath)).status()).toBe(404);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
    `/p/${slug}`,
  );
  await expect(page.locator("#slug")).not.toHaveAttribute("readonly");
});

test("moderation cannot be bypassed and a cleared block permits explicit republishing", async ({
  page,
  request,
}) => {
  const p = (await owner.from("profiles").select("id,revision").single()).data!;
  expect(
    (await owner.rpc("admin_allow_publication", { target_profile_id: p.id }))
      .error?.code,
  ).toBe("42501");
  expect(
    (
      await admin
        .from("account_roles")
        .insert({ user_id: moderatorId, role: "admin" })
    ).error,
  ).toBeNull();
  expect(
    (
      await moderator.rpc("admin_unpublish_profile", {
        target_profile_id: p.id,
      })
    ).error,
  ).toBeNull();
  await edit(page);
  const publication = page.getByRole("region", {
    name: "Видимость профиля",
    exact: true,
  });
  await expect(
    publication.getByRole("button", {
      name: "Сделать профиль видимым",
      exact: true,
    }),
  ).toBeDisabled();
  expect(
    (await owner.rpc("publish_profile", { expected_revision: p.revision }))
      .error?.code,
  ).toBe("42501");
  expect(
    (
      await moderator.rpc("admin_allow_publication", {
        target_profile_id: p.id,
      })
    ).error,
  ).toBeNull();
  await page.reload();
  await publication
    .getByRole("button", { name: "Сделать профиль видимым", exact: true })
    .click();
  await expect(
    publication.getByRole("link", { name: "Посмотреть профиль" }),
  ).toBeVisible();
  expect((await request.get(`/ru/p/${slug}`)).status()).toBe(200);
});
