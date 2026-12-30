import {
  chooseSearchOption,
  openSearchSelect,
  addServiceCity,
} from "./search-select-helpers";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { test, expect, type Page } from "@playwright/test";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const api = "http://127.0.0.1:54321";
const origin = "http://127.0.0.1:3000";
const password = "Local-Profile-Tests-123!";
const suffix = randomUUID().slice(0, 8);
const emailA = `profile-a-${suffix}@mesto.test`;
const emailB = `profile-b-${suffix}@mesto.test`;
const slug = `profile-a-${suffix}`;
let ownerA: string;
let ownerB: string;
let admin: SupabaseClient<Database>;
let clientA: SupabaseClient<Database>;
let clientB: SupabaseClient<Database>;
let anonymous: SupabaseClient<Database>;

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== origin ||
    !process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")
  )
    throw new Error(
      "Profile tests require disposable local Supabase with server-only upload access",
    );
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  admin = createClient<Database>(api, process.env.SUPABASE_SECRET_KEY, options);
  const a = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email: emailA,
    password,
    email_confirm: true,
  });
  const b = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email: emailB,
    password,
    email_confirm: true,
  });
  if (!a.data.user || !b.data.user)
    throw new Error("Unable to create local test accounts");
  ownerA = a.data.user.id;
  ownerB = b.data.user.id;
  clientA = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  clientB = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  anonymous = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  if (
    (await clientA.auth.signInWithPassword({ email: emailA, password }))
      .error ||
    (await clientB.auth.signInWithPassword({ email: emailB, password })).error
  )
    throw new Error("Unable to authenticate test accounts");
  // These specs cover the settings editor; new accounts start in the setup
  // wizard (profile-setup.spec.ts), so give account A a finished-setup draft.
  if ((await clientA.from("profiles").insert({ slug: `${slug}-draft` })).error)
    throw new Error("Unable to create the editor draft");
});

async function openSection(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Разделы настроек профиля" })
    .getByRole("link", { name, exact: true })
    .click();
  await expect(page.locator("#settings-heading")).toHaveText(name);
}

test.afterAll(async () => {
  if (!admin) return;
  const ids = [ownerA, ownerB].filter(Boolean);
  if (!ids.length) return;
  const profiles = await admin
    .from("profiles")
    .select("id")
    .in("owner_id", ids);
  if (profiles.data?.length) {
    const assets = await admin
      .from("profile_assets")
      .select("object_path")
      .in(
        "profile_id",
        profiles.data.map((row) => row.id),
      );
    if (assets.data?.length)
      await admin.storage
        .from("profile-images")
        .remove(assets.data.map((row) => row.object_path));
  }
  for (const id of ids) {
    const result = await admin.auth.admin.deleteUser(id);
    if (result.error) throw new Error("Unable to clean up local test account");
  }
});

async function login(page: Page, email: string, locale = "ru") {
  await page.goto(`/${locale}/login?intent=specialist`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator('.auth-form button[type="submit"]').click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard/profile$`));
  await page.goto(`/${locale}/dashboard/profile`);
}

test("unsaved profile input survives reload, validation errors and locale changes", async ({
  page,
}) => {
  await login(page, emailA);
  await page.locator("#displayName").fill("Новый специалист");
  await page.locator("#description").fill("טיוטה שלא נשמרה");
  await openSection(page, "Контакты и территория");
  await page.locator("#phone").fill("invalid-phone");
  await page.reload();
  await expect(page.locator("#displayName")).toHaveValue("Новый специалист");
  await expect(page.locator("#description")).toHaveValue("טיוטה שלא נשמרה");
  // Name, description and a (still invalid) phone fill 3 of 7 completion steps.
  await expect(page.locator("progress")).toHaveAttribute("value", "43");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.locator("#phone-error")).toBeVisible();
  await expect(page.locator("#phone")).toHaveValue("invalid-phone");
  await page.goto("/he/dashboard/profile");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#description")).toHaveValue("טיוטה שלא נשמרה");
  await expect(page.locator("#phone")).toHaveValue("invalid-phone");
});

test("address errors replace the hint and capital letters become small", async ({
  page,
}) => {
  await login(page, emailA);
  const field = page.locator("#slug");
  const hint = page.locator("#slug-hint");
  const error = page.locator("#slug-error");
  const save = page.getByRole("button", { name: "Сохранить изменения" });
  await expect(hint).toBeVisible();
  await field.fill("ab");
  await expect(hint).toBeVisible();
  await save.click();
  await expect(error).toHaveText("Слишком коротко: меньше 3 символов.");
  await expect(hint).toHaveCount(0);
  await expect(field).toBeFocused();
  await expect(page.getByText("Проверьте отмеченные поля.")).toHaveCount(0);
  await field.fill("анна");
  await expect(error).toHaveText(
    "В адресе могут быть только латинские буквы, цифры, - и _.",
  );
  // Another account already uses this address.
  const taken = `taken_${suffix}`;
  expect(
    (await clientB.from("profiles").insert({ slug: taken })).error,
  ).toBeNull();
  await field.fill(taken.toUpperCase());
  await expect(hint).toBeVisible();
  await save.click();
  await expect(error).toHaveText("Этот адрес уже занят.");
  await expect(hint).toHaveCount(0);
  await admin.from("profiles").delete().eq("slug", taken);
  await field.fill(`Anna_${suffix}`);
  await expect(hint).toBeVisible();
  await save.click();
  await expect(
    page.getByText("Изменения сохранены. Профиль пока виден только вам.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(field).toHaveValue(`anna_${suffix}`);
});

test("draft saves, survives reload and rejects stale tabs without losing their input", async ({
  page,
  context,
}) => {
  await login(page, emailA);
  const categoryCount = await anonymous
    .from("categories")
    .select("code", { count: "exact", head: true })
    .eq("active", true);
  expect(categoryCount.error).toBeNull();
  expect(categoryCount.count).toBeGreaterThanOrEqual(230);
  // Each settings section saves on its own.
  const saved = page.getByText(
    "Изменения сохранены. Профиль пока виден только вам.",
    { exact: true },
  );
  await page
    .getByLabel("Имя или название", { exact: true })
    .fill("Анна · תיקונים");
  await page
    .getByLabel("Короткий адрес профиля в Mesto", { exact: true })
    .fill(slug);
  await page
    .getByLabel("О себе на русском", { exact: true })
    .fill("Ремонт и помощь по дому");
  await page.getByLabel("Лаванда", { exact: true }).check();
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(saved).toBeVisible();
  await openSection(page, "Контакты и территория");
  await addServiceCity(page, "Хайфа");
  await page.getByLabel("Телефон", { exact: true }).fill("050-123-4567");
  await page.getByLabel("WhatsApp", { exact: true }).fill("0501234567");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(saved).toBeVisible();
  await openSection(page, "Работы и услуги");
  await openSearchSelect(page, "categoryCode");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(
    categoryCount.count!,
  );
  await chooseSearchOption(
    page,
    "categoryCode",
    "ремонт окон",
    "Установка и ремонт окон",
  );
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(page.locator("#categoryCode")).toHaveValue("window-repair");
  await expect(page.getByLabel("Телефон", { exact: true })).toHaveValue(
    "+972501234567",
  );
  await expect(
    page.getByLabel("Имя или название", { exact: true }),
  ).toHaveValue("Анна · תיקונים");
  await openSection(page, "Основное");
  const stale = await context.newPage();
  await stale.goto("/ru/dashboard/profile");
  await page
    .getByLabel("О себе на русском", { exact: true })
    .fill("Обновлено в первой вкладке");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByText("Изменения сохранены. Профиль пока виден только вам.", {
      exact: true,
    }),
  ).toBeVisible();
  await stale
    .getByLabel("Имя или название", { exact: true })
    .fill("Несохранённое имя");
  await stale.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    stale.getByText(/Профиль изменился в другой вкладке/),
  ).toBeVisible();
  await expect(
    stale.getByLabel("Имя или название", { exact: true }),
  ).toHaveValue("Несохранённое имя");
  await stale.close();
  expect(
    (await clientA.from("profiles").insert({ slug: `second-${suffix}` })).error
      ?.code,
  ).toBe("23505");
  expect(
    (await anonymous.from("published_profiles").select("slug").eq("slug", slug))
      .data,
  ).toEqual([]);
});

test("images are processed, private and protected against malformed and stale requests", async ({
  page,
  context,
  request,
}) => {
  await login(page, emailA);
  const before = (await clientA.from("profiles").select("revision").single())
    .data!;
  const image = await sharp({
    create: { width: 900, height: 600, channels: 3, background: "#336699" },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  await page
    .getByLabel("О себе на русском", { exact: true })
    .fill("Текст переживает загрузку изображения");
  await expect(
    page.getByLabel("О себе на русском", { exact: true }),
  ).toHaveValue("Текст переживает загрузку изображения");
  await page.getByLabel("Аватар", { exact: true }).setInputFiles({
    name: "avatar.jpg",
    mimeType: "image/jpeg",
    buffer: image,
  });
  await page
    .getByRole("dialog", { name: "Настроить аватар" })
    .getByRole("button", { name: "Сохранить аватар", exact: true })
    .click();
  await expect(
    page.getByText("Изображение подготовлено. Сохраните раздел «Основное».", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByLabel("О себе на русском", { exact: true }),
  ).toHaveValue("Текст переживает загрузку изображения");
  let profile = (
    await clientA.from("profiles").select("avatar_asset_id,revision").single()
  ).data!;
  expect(profile.revision).toBe(before.revision + 1);
  const avatarId = profile.avatar_asset_id;
  if (!avatarId) throw new Error("Avatar was not saved");
  const asset = (
    await admin
      .from("profile_assets")
      .select("object_path,mime_type,width,height")
      .eq("id", avatarId)
      .single()
  ).data!;
  expect(asset).toMatchObject({
    mime_type: "image/webp",
    width: 512,
    height: 512,
  });
  const download = await admin.storage
    .from("profile-images")
    .download(asset.object_path);
  const metadata = await sharp(
    Buffer.from(await download.data!.arrayBuffer()),
  ).metadata();
  expect(metadata.exif).toBeUndefined();
  expect(
    (await anonymous.storage.from("profile-images").download(asset.object_path))
      .error,
  ).toBeTruthy();
  const signedUrl = await page
    .locator('[data-profile-image-picker="avatar"] img')
    .getAttribute("src");
  expect((await page.request.get(signedUrl!)).status()).toBe(200);
  expect((await request.get(signedUrl!)).status()).toBe(404);
  const coverResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/images") &&
      response.request().method() === "POST",
  );
  await page.getByLabel("Обложка", { exact: true }).setInputFiles({
    name: "cover.jpg",
    mimeType: "image/jpeg",
    buffer: image,
  });
  await page
    .getByRole("dialog", { name: "Настроить обложку" })
    .getByRole("button", { name: "Сохранить обложку", exact: true })
    .click();
  expect((await coverResponse).status()).toBe(200);
  profile = (
    await clientA.from("profiles").select("avatar_asset_id,revision").single()
  ).data!;
  const coverId = (
    await clientA.from("profiles").select("cover_asset_id").single()
  ).data!.cover_asset_id;
  if (!coverId) throw new Error("Cover was not saved");
  expect(
    (
      await admin
        .from("profile_assets")
        .select("width,height")
        .eq("id", coverId)
        .single()
    ).data,
  ).toMatchObject({ width: 1600, height: 900 });
  const multipart = (
    buffer: Buffer,
    mimeType: string,
    revision = profile.revision,
  ) => ({
    kind: "avatar",
    revision: String(revision),
    file: { name: "test", mimeType, buffer },
  });
  const headers = { Origin: origin };
  expect(
    (
      await context.request.post("/api/images", {
        headers,
        multipart: multipart(Buffer.from("<svg/>"), "image/png"),
      })
    ).status(),
  ).toBe(415);
  expect(
    (
      await context.request.post("/api/images", {
        headers,
        // A photo that was not copied to the end.
        multipart: multipart(
          image.subarray(0, Math.floor(image.length / 2)),
          "image/jpeg",
        ),
      })
    ).status(),
  ).toBe(415);
  expect(
    (
      await context.request.post("/api/images", {
        headers,
        multipart: multipart(Buffer.alloc(5 * 1024 * 1024 + 1), "image/jpeg"),
      })
    ).status(),
  ).toBe(413);
  expect(
    (
      await context.request.post("/api/images", {
        headers,
        multipart: multipart(image, "image/jpeg", before.revision),
      })
    ).status(),
  ).toBe(409);
  expect(
    (
      await context.request.post("/api/images", {
        headers: { Origin: "https://evil.test" },
        multipart: multipart(image, "image/jpeg"),
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/images", {
        headers,
        multipart: multipart(image, "image/jpeg"),
      })
    ).status(),
  ).toBe(401);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByText("Изменения сохранены. Профиль пока виден только вам.", {
      exact: true,
    }),
  ).toBeVisible();
  const publishedRevision = (
    await clientA.from("profiles").select("revision").single()
  ).data!.revision;
  expect(
    (
      await clientA.rpc("publish_profile", {
        expected_revision: publishedRevision,
      })
    ).error,
  ).toBeNull();
  const filteredCatalog = await request.get(
    "/ru?category=window-repair&city=haifa",
  );
  expect(filteredCatalog.status()).toBe(200);
  expect(await filteredCatalog.text()).toContain(`href="/ru/p/${slug}"`);
  const replacementResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/images") &&
      response.request().method() === "POST",
  );
  await page.getByLabel("Аватар", { exact: true }).setInputFiles({
    name: "replacement.jpg",
    mimeType: "image/jpeg",
    buffer: image,
  });
  await page
    .getByRole("dialog", { name: "Настроить аватар" })
    .getByRole("button", { name: "Сохранить аватар", exact: true })
    .click();
  expect((await replacementResponse).status()).toBe(200);
  await expect(
    page.getByText("Изображение подготовлено. Сохраните раздел «Основное».", {
      exact: true,
    }),
  ).toBeVisible();
  const replacement = (
    await clientA.from("profiles").select("avatar_asset_id").single()
  ).data!;
  expect(replacement.avatar_asset_id).not.toBe(profile.avatar_asset_id);
  if (!replacement.avatar_asset_id)
    throw new Error("Replacement avatar was not saved");
  const privateReplacement = (
    await admin
      .from("profile_assets")
      .select("object_path")
      .eq("id", replacement.avatar_asset_id)
      .single()
  ).data!;
  expect(
    (
      await anonymous.storage
        .from("profile-images")
        .download(privateReplacement.object_path)
    ).error,
  ).toBeTruthy();
  expect(
    (
      await anonymous
        .from("published_profiles")
        .select("avatar_asset_id")
        .eq("slug", slug)
        .single()
    ).data!.avatar_asset_id,
  ).toBe(profile.avatar_asset_id);
  expect(
    (await anonymous.storage.from("profile-images").download(asset.object_path))
      .error,
  ).toBeNull();
  expect((await clientA.rpc("unpublish_profile")).error).toBeNull();
});

test("another account cannot read or overwrite a draft; Hebrew mobile editor fits the viewport", async ({
  page,
  context,
}) => {
  const profileA = (
    await admin
      .from("profiles")
      .select("id,avatar_asset_id")
      .eq("owner_id", ownerA)
      .single()
  ).data!;
  if (!profileA.avatar_asset_id) throw new Error("Missing fixture avatar");
  expect(
    (
      await clientB
        .from("profile_assets")
        .select("id")
        .eq("id", profileA.avatar_asset_id)
    ).data,
  ).toEqual([]);
  expect(
    (await clientB.from("profiles").select("id").eq("id", profileA.id)).data,
  ).toEqual([]);
  expect(
    (
      await clientB
        .from("profiles")
        .update({ display_name: "Intruder" })
        .eq("id", profileA.id)
        .select("id")
    ).data,
  ).toEqual([]);
  expect(
    (await clientB.from("profiles").insert({ slug: `profile-b-${suffix}` }))
      .error,
  ).toBeNull();
  expect(
    (
      await clientB
        .from("profiles")
        .update({ avatar_asset_id: profileA.avatar_asset_id })
        .eq("owner_id", ownerB)
    ).error?.code,
  ).toBe("23514");
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, emailB, "he");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const response = await context.request.post("/api/images", {
    headers: { Origin: origin },
    multipart: {
      kind: "avatar",
      revision: "1",
      profileId: profileA.id,
      file: {
        name: "fake.png",
        mimeType: "image/png",
        buffer: Buffer.from("<svg/>"),
      },
    },
  });
  expect(response.status()).toBe(400);
  const html = await (
    await context.request.get("/he/dashboard/profile")
  ).text();
  if (html.includes(process.env.SUPABASE_SECRET_KEY!))
    throw new Error("Server-only key leaked into HTML");
});
