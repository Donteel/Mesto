import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import type { Database } from "../../src/types/database";
import { openSearchSelect } from "./search-select-helpers";
import { CONSENT_VERSION } from "../../src/features/consent/version";

function localAdmin() {
  const api = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (
    !api ||
    !secret ||
    !["localhost", "127.0.0.1"].includes(new URL(api).hostname)
  )
    throw new Error("Profile setup test requires disposable local Supabase");
  return createClient<Database>(api, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function createAccount(admin: ReturnType<typeof localAdmin>) {
  const email = `setup-${randomUUID()}@mesto.test`;
  const password = `Setup-${randomUUID()}!`;
  const { data, error } = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user)
    throw error ?? new Error("Unable to create setup test account");
  return { id: data.user.id, email, password };
}

async function login(page: Page, account: { email: string; password: string }) {
  await page.goto("/ru/login?intent=specialist");
  await page.locator("#email").fill(account.email);
  await page.locator("#password").fill(account.password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Создадим ваш профиль" }),
  ).toBeVisible();
}

const next = (page: Page) =>
  page.getByRole("button", { name: "Далее", exact: true }).click();
const skip = (page: Page) =>
  page.getByRole("button", { name: "Пропустить", exact: true });
const screen = (page: Page, name: string) =>
  expect(page.getByRole("heading", { name, exact: true })).toBeVisible();

test("setup requires a category and an area, and retains unfinished input when going back", async ({
  page,
}) => {
  const admin = localAdmin();
  const account = await createAccount(admin);
  try {
    await login(page, account);
    await expect(page.locator("#description")).toHaveCount(0);
    await next(page);
    await expect(page.locator("#setup-name-error")).toBeVisible();
    await page.locator("#displayName").fill("Специалист тест");
    await page.reload();
    await expect(page.locator("#displayName")).toHaveValue("Специалист тест");
    await next(page);
    await screen(page, "Фото или логотип");
    await page.reload();
    await screen(page, "Фото или логотип");
    await skip(page).click();

    await screen(page, "Чем вы занимаетесь");
    await expect(skip(page)).toHaveCount(0);
    await next(page);
    await expect(page.locator("#categoryCode-error")).toHaveText(
      "Выберите категорию.",
    );
    // The page is not created yet: the cabinet is still the client's one.
    await page.goto("/ru/dashboard");
    await expect(
      page.getByRole("link", { name: "Создать профиль мастера", exact: true }),
    ).toBeVisible();
    await page.goto("/ru/dashboard/profile");
    await screen(page, "Чем вы занимаетесь");
    await openSearchSelect(page, "categoryCode");
    await page.getByRole("listbox").getByRole("option").first().click();
    await next(page);

    await screen(page, "Где вы работаете");
    await expect(skip(page)).toHaveCount(0);
    await next(page);
    await expect(
      page.locator("#service-areas").getByRole("alert"),
    ).toBeVisible();
    await page.getByRole("checkbox", { name: "Вся страна" }).check();
    await next(page);

    await screen(page, "О себе и услугах");
    await skip(page).click();
    await screen(page, "Как с вами связаться");
    await page.locator("#phone").fill("unfinished");
    await page.getByRole("button", { name: "Назад", exact: true }).click();
    await screen(page, "О себе и услугах");
    await next(page);
    await expect(page.locator("#phone")).toHaveValue("unfinished");
    await page
      .getByRole("button", { name: "Добавлю позже", exact: true })
      .click();
    await expect(page).toHaveURL(/\/ru\/dashboard$/);
    // Name, category and area fill 3 of 7 completion steps.
    await expect(
      page.getByRole("progressbar", { name: "Заполнение профиля" }),
    ).toHaveAttribute("value", "43");
    const profile = await admin
      .from("profiles")
      .select("onboarding_step,phone,slug,service_country,category_code")
      .eq("owner_id", account.id)
      .single();
    expect(profile.error).toBeNull();
    expect(profile.data).toEqual({
      onboarding_step: 6,
      phone: null,
      slug: "spetsialist-test",
      service_country: true,
      category_code: expect.any(String),
    });
    await page.goto("/ru/dashboard/profile");
    await screen(page, "Настройки профиля");
  } finally {
    const deleted = await admin.auth.admin.deleteUser(account.id);
    if (deleted.error) throw deleted.error;
  }
});

test("setup asks for the about text in Russian and in Hebrew", async ({
  page,
}) => {
  const admin = localAdmin();
  const account = await createAccount(admin);
  const stored = async () =>
    (
      await admin
        .from("profiles")
        .select("description,description_extra")
        .eq("owner_id", account.id)
        .single()
    ).data;
  const russian = page.getByLabel("О себе на русском", { exact: true });
  const hebrew = page.getByLabel("О себе на иврите", { exact: true });
  try {
    await login(page, account);
    await page.locator("#displayName").fill("Два языка");
    await next(page);
    await skip(page).click();
    await openSearchSelect(page, "categoryCode");
    await page.getByRole("listbox").getByRole("option").first().click();
    await next(page);
    await page.getByRole("checkbox", { name: "Вся страна" }).check();
    await next(page);
    await screen(page, "О себе и услугах");

    // Hebrew alone is enough: it becomes the page's main text.
    await hebrew.fill("מניקור בחיפה");
    await next(page);
    await screen(page, "Как с вами связаться");
    expect(await stored()).toEqual({
      description: "מניקור בחיפה",
      description_extra: "",
    });
    await page.getByRole("button", { name: "Назад", exact: true }).click();
    await expect(russian).toHaveValue("");
    await expect(hebrew).toHaveValue("מניקור בחיפה");
    await russian.fill("Маникюр в Хайфе");
    await next(page);
    await screen(page, "Как с вами связаться");
    expect(await stored()).toEqual({
      description: "Маникюр в Хайфе",
      description_extra: "מניקור בחיפה",
    });
    await page
      .getByRole("button", { name: "Добавлю позже", exact: true })
      .click();
    await expect(page).toHaveURL(/\/ru\/dashboard$/);
    await expect(page.locator('[data-slot="about"]')).toContainText(
      "Маникюр в Хайфе",
    );
    await page.goto("/he/dashboard");
    await expect(page.locator('[data-slot="about"]')).toContainText(
      "מניקור בחיפה",
    );

    // The settings have the same two fields and save them the same way.
    await page.goto("/ru/dashboard/profile");
    await expect(russian).toHaveValue("Маникюр в Хайфе");
    await russian.fill("");
    await page.getByRole("button", { name: "Сохранить изменения" }).click();
    await expect
      .poll(stored)
      .toEqual({ description: "מניקור בחיפה", description_extra: "" });
    await expect(russian).toHaveValue("");
    await expect(hebrew).toHaveValue("מניקור בחיפה");
  } finally {
    const deleted = await admin.auth.admin.deleteUser(account.id);
    if (deleted.error) throw deleted.error;
  }
});

test("setup starts from the name and photo the account already has", async ({
  page,
}) => {
  const admin = localAdmin();
  const account = await createAccount(admin);
  const assetId = randomUUID();
  const path = `${assetId}.webp`;
  const files = [["account-avatars", path]];
  try {
    const photo = await sharp({
      create: { width: 256, height: 256, channels: 3, background: "#0000ff" },
    })
      .webp()
      .toBuffer();
    const uploaded = await admin.storage
      .from("account-avatars")
      .upload(path, photo, { contentType: "image/webp" });
    expect(uploaded.error).toBeNull();
    const asset = await admin.from("account_avatar_assets").insert({
      id: assetId,
      owner_id: account.id,
      byte_size: photo.length,
      width: 256,
      height: 256,
    });
    expect(asset.error).toBeNull();
    const identity = await admin.from("account_identities").insert({
      user_id: account.id,
      display_name: "Мария Коэн",
      avatar_asset_id: assetId,
    });
    expect(identity.error).toBeNull();

    await login(page, account);
    await expect(page.locator("#displayName")).toHaveValue("Мария Коэн");
    await page.locator("#displayName").fill("Студия Марии");
    await next(page);
    await screen(page, "Фото или логотип");
    const shown = page.locator('[data-profile-image-picker="avatar"] img');
    await expect(shown).toHaveAttribute(
      "src",
      `/api/account/avatar/${assetId}`,
    );
    await expect(
      page.getByRole("button", { name: "Без фото", exact: true }),
    ).toBeVisible();
    await next(page);
    await screen(page, "Чем вы занимаетесь");
    const profile = await admin
      .from("profiles")
      .select("id,display_name,avatar_asset_id,onboarding_step")
      .eq("owner_id", account.id)
      .single();
    expect(profile.data).toMatchObject({
      display_name: "Студия Марии",
      onboarding_step: 2,
      avatar_asset_id: expect.any(String),
    });
    const copy = profile.data!.avatar_asset_id!;
    files.push(["profile-images", `${copy}.webp`]);
    const image = await page.request.get(`/api/profile-images/${copy}`);
    expect(image.status()).toBe(200);
    const stats = await sharp(await image.body()).stats();
    expect(stats.channels[2]!.mean).toBeGreaterThan(200);
    // The account keeps its own name.
    const kept = await admin
      .from("account_identities")
      .select("display_name")
      .eq("user_id", account.id)
      .single();
    expect(kept.data?.display_name).toBe("Мария Коэн");
    // Going back shows the page's own photo, with nothing left to skip.
    await page.getByRole("button", { name: "Назад", exact: true }).click();
    await expect(shown).toHaveAttribute("src", `/api/profile-images/${copy}`);
    await expect(skip(page)).toHaveCount(0);
  } finally {
    for (const [bucket, name] of files)
      await admin.storage.from(bucket!).remove([name!]);
    const deleted = await admin.auth.admin.deleteUser(account.id);
    if (deleted.error) throw deleted.error;
  }
});
