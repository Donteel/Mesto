import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Locator, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

const api = "http://127.0.0.1:54321";
const slug = `products-${randomUUID().slice(0, 8)}`;
const email = `${slug}@mesto.test`;
const password = "Local-Products-12345!";
let service: SupabaseClient<Database>;
let owner: SupabaseClient<Database>;
let userId: string;
let profileId: string;

// A saved service needs no second "save the section" click: a visible page
// updates by itself, a hidden one has nothing public to update.
async function waitCatalogSaved(
  page: Page,
  editor: Locator,
  message = "Товар сохранён",
) {
  await expect(editor.getByRole("status")).toContainText(message);
  await expect(
    page.getByRole("button", { name: "Сохранить изменения" }),
  ).toBeDisabled();
}

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  )
    throw new Error("Product tests require disposable local Supabase");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  service = createClient<Database>(
    api,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  owner = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  const created = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  if (created.error || !created.data.user)
    throw new Error("Unable to create product fixture");
  userId = created.data.user.id;
  await owner.auth.signInWithPassword({ email, password });
  const profile = await owner
    .from("profiles")
    .insert({
      slug,
      display_name: "Product fixture",
      description: "Test catalog",
      category_code: "photography",
      service_country: true,
      phone: "+972500000000",
      whatsapp: "+972500000000",
    })
    .select("id")
    .single();
  if (profile.error) throw new Error("Unable to create fixture profile");
  profileId = profile.data.id;
});
test.afterAll(async () => {
  if (!service) return;
  if (owner) await owner.rpc("unpublish_profile");
  if (profileId) {
    const assets = await service
      .from("product_assets")
      .select("object_path")
      .eq("profile_id", profileId);
    if (assets.data?.length)
      await service.storage
        .from("profile-products")
        .remove(assets.data.map((row) => row.object_path));
  }
  if (userId && (await service.auth.admin.deleteUser(userId)).error)
    throw new Error("Product fixture cleanup failed");
});

test("optional catalog supports photo, exact prices, pending edits, hiding and removal", async ({
  page,
  request,
  browser,
}) => {
  const photo = await sharp({
    create: { width: 700, height: 500, channels: 3, background: "#c7dcbc" },
  })
    .jpeg()
    .toBuffer();
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  // Products live in the catalog settings section.
  await page.goto("/ru/dashboard/profile#catalog");
  const editor = page.locator("#profile-products");
  await editor
    .getByRole("button", { name: "Добавить товар", exact: true })
    .click();
  await editor
    .getByLabel("Название товара", { exact: true })
    .fill("Test product");
  await editor
    .getByLabel("Описание товара", { exact: true })
    .fill("Product description");
  await editor.getByLabel("Цена, ₪", { exact: true }).fill("123,45");
  await editor.getByLabel("Фото товара", { exact: true }).setInputFiles({
    name: "product.jpg",
    mimeType: "image/jpeg",
    buffer: photo,
  });
  await editor
    .getByRole("button", { name: "Сохранить товар", exact: true })
    .click();
  await waitCatalogSaved(page, editor);
  const row = await owner
    .from("profile_products")
    .select("id,asset_id,price_agorot")
    .eq("profile_id", profileId)
    .single();
  expect(row.data?.price_agorot).toBe(12345);
  const asset = row.data!.asset_id;
  expect((await request.get(`/api/product-images/${asset}`)).status()).toBe(
    404,
  );
  expect(
    (await page.request.get(`/api/product-images/${asset}`)).status(),
  ).toBe(200);
  await page
    .getByRole("button", { name: "Сделать профиль видимым", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Посмотреть профиль", exact: true }),
  ).toBeVisible();
  expect((await request.get(`/api/product-images/${asset}`)).status()).toBe(
    200,
  );
  const visitor = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    const publicPage = await visitor.newPage();
    await publicPage.goto(`/he/p/${slug}`);
    await expect(publicPage.locator("#products")).toContainText("Test product");
    // Главная previews the catalog; the full list waits in the catalog tab.
    const preview = publicPage.locator('[data-slot="products"]');
    await expect(preview.locator("[data-product-description]")).toBeVisible();
    await publicPage
      .getByRole("button", { name: "פתיחת המוצר: Test product" })
      .click();
    const dialog = publicPage.getByRole("dialog");
    await expect(dialog).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(dialog).toContainText("Product description");
    await expect(
      dialog.getByRole("link", { name: "שליחת הודעה" }),
    ).toHaveAttribute(
      "href",
      `/he/messages/new?profile=${slug}&product=${row.data!.id}`,
    );
    await expect(dialog.getByRole("link", { name: "התקשרו" })).toHaveAttribute(
      "href",
      "tel:+972500000000",
    );
    await publicPage.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(
      publicPage.getByRole("button", { name: "פתיחת המוצר: Test product" }),
    ).toBeFocused();
    await editor
      .getByRole("button", { name: "Изменить товар", exact: true })
      .click();
    await editor.getByLabel("Цена, ₪", { exact: true }).fill("150");
    await editor
      .getByRole("button", { name: "Сохранить товар", exact: true })
      .click();
    // A changed service of a visible profile goes live at once.
    await waitCatalogSaved(page, editor);
    await expect(
      page.getByRole("button", { name: "Обновить профиль", exact: true }),
    ).toHaveCount(0);
    await expect
      .poll(
        async () =>
          (
            await owner
              .from("published_products")
              .select("price_agorot")
              .eq("id", row.data!.id)
              .single()
          ).data?.price_agorot,
      )
      .toBe(15000);
    await page
      .getByRole("button", { name: "Скрыть профиль", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Сделать профиль видимым",
        exact: true,
      }),
    ).toBeEnabled();
    expect((await request.get(`/api/product-images/${asset}`)).status()).toBe(
      404,
    );
    await page
      .getByRole("button", { name: "Сделать профиль видимым", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: "Посмотреть профиль", exact: true }),
    ).toBeVisible();
    await editor
      .getByRole("button", { name: "Удалить товар", exact: true })
      .click();
    await editor
      .getByRole("button", { name: "Удалить товар", exact: true })
      .click();
    await waitCatalogSaved(page, editor, "Товар удалён");
    await expect
      .poll(
        async () =>
          (
            await owner
              .from("published_products")
              .select("id")
              .eq("id", row.data!.id)
          ).data?.length,
      )
      .toBe(0);
    await publicPage.reload();
    await expect(publicPage.locator("#products")).toHaveCount(0);
    expect((await request.get(`/api/product-images/${asset}`)).status()).toBe(
      404,
    );
  } finally {
    await visitor.close();
  }
});

test("the owner's page adds a service in place and visitors see it", async ({
  page,
  browser,
}) => {
  const photo = await sharp({
    create: { width: 700, height: 500, channels: 3, background: "#c7dcbc" },
  })
    .jpeg()
    .toBuffer();
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  const add = page
    .locator('[data-slot="products"]')
    .getByRole("button", { name: "Добавить услугу" });
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Сохранить" });
  await add.click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText("Проверьте название");
  await dialog.getByLabel("Название", { exact: true }).fill("Стрижка");
  await dialog.getByLabel("Цена, ₪", { exact: true }).fill("120,50");
  await save.click();
  await expect(dialog.getByRole("alert")).toHaveText("Добавьте фото.");
  // Closing the form keeps what was typed.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await add.click();
  await expect(dialog.getByLabel("Название", { exact: true })).toHaveValue(
    "Стрижка",
  );
  await dialog
    .getByLabel("Фото", { exact: true })
    .setInputFiles({ name: "cut.jpg", mimeType: "image/jpeg", buffer: photo });
  // A change made elsewhere asks for one more click and loses nothing.
  const current = await owner
    .from("profiles")
    .select("revision")
    .eq("id", profileId)
    .single();
  const bumped = await owner.rpc("save_profile_section", {
    expected_revision: current.data!.revision,
    section: "hours",
    changes: { working_hours: null, by_appointment: true },
  });
  expect(bumped.error).toBeNull();
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText("в другой вкладке");
  await expect(async () => {
    if (await dialog.isVisible()) await save.click({ timeout: 2_000 });
    await expect(dialog).toBeHidden({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.getByText("Услуга добавлена")).toBeVisible();
  await expect(page.locator('[data-slot="products"]')).toContainText("Стрижка");
  const saved = await owner
    .from("profile_products")
    .select("name,price_agorot")
    .eq("profile_id", profileId);
  expect(saved.data).toEqual([{ name: "Стрижка", price_agorot: 12050 }]);
  const visitor = await browser.newContext();
  try {
    const publicPage = await visitor.newPage();
    await publicPage.goto(`/ru/p/${slug}`);
    await expect(publicPage.locator('[data-slot="products"]')).toContainText(
      "Стрижка",
    );
  } finally {
    await visitor.close();
  }
});
