import { openHeaderMenu, switchSiteLanguage } from "./header-helpers";
import { readTeamWelcome } from "./team-helpers";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";
test.describe.configure({ mode: "serial" });
const api = "http://127.0.0.1:54321",
  slug = "account-" + randomUUID().slice(0, 8),
  password = "Local-Account-12345!",
  emails = [slug + "-owner@mesto.test", slug + "-client@mesto.test"];
let service: SupabaseClient<Database>,
  owner: SupabaseClient<Database>,
  profileId: string,
  workId: string;
const users: string[] = [],
  imagePaths: string[] = [],
  workPaths: string[] = [];
test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  )
    throw new Error("Local account fixtures only");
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
  for (const email of emails) {
    const created = await service.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email,
      password,
      email_confirm: true,
    });
    if (!created.data.user) throw new Error("Unable to create account fixture");
    users.push(created.data.user.id);
  }
  expect(
    (await owner.auth.signInWithPassword({ email: emails[0], password })).error,
  ).toBeNull();
  const profile = await owner
    .from("profiles")
    .insert({
      slug,
      display_name: "Public account fixture",
      description: "Public description",
      city_code: "haifa",
      category_code: "beauty",
    })
    .select("id,revision")
    .single();
  if (!profile.data) throw new Error("Unable to create fixture profile");
  profileId = profile.data.id;
  expect(
    (
      await owner.rpc("publish_profile", {
        expected_revision: profile.data.revision,
      })
    ).error,
  ).toBeNull();
  await readTeamWelcome(owner);
  const assets: { avatar?: string; cover?: string } = {};
  for (const kind of ["avatar", "cover"] as const) {
    const id = randomUUID(),
      path = id + ".webp",
      width = kind === "avatar" ? 512 : 1600,
      height = kind === "avatar" ? 512 : 900;
    const bytes = await sharp({
      create: {
        width,
        height,
        channels: 3,
        background: kind === "avatar" ? "#d89b7a" : "#416859",
      },
    })
      .webp()
      .toBuffer();
    expect(
      (
        await service.storage
          .from("profile-images")
          .upload(path, bytes, { contentType: "image/webp" })
      ).error,
    ).toBeNull();
    imagePaths.push(path);
    expect(
      (
        await service.from("profile_assets").insert({
          id,
          profile_id: profileId,
          kind,
          object_path: path,
          mime_type: "image/webp",
          byte_size: bytes.length,
          width,
          height,
        })
      ).error,
    ).toBeNull();
    assets[kind] = id;
  }
  const changed = await owner
    .from("profiles")
    .update({
      display_name: "My latest profile",
      description: "Private saved description",
      avatar_asset_id: assets.avatar,
      cover_asset_id: assets.cover,
    })
    .eq("id", profileId)
    .select("revision")
    .single();
  if (!changed.data) throw new Error("Unable to prepare account fixture");
  workId = randomUUID();
  const path = workId + ".webp",
    bytes = await sharp({
      create: { width: 400, height: 300, channels: 3, background: "#e8d7bd" },
    })
      .webp()
      .toBuffer();
  expect(
    (
      await service.storage
        .from("profile-works")
        .upload(path, bytes, { contentType: "image/webp" })
    ).error,
  ).toBeNull();
  workPaths.push(path);
  expect(
    (
      await service.from("work_assets").insert({
        id: workId,
        profile_id: profileId,
        kind: "image",
        object_path: path,
        byte_size: bytes.length,
        width: 400,
        height: 300,
      })
    ).error,
  ).toBeNull();
  const attached = await owner.rpc("attach_profile_work", {
    target_asset_id: workId,
    expected_revision: changed.data.revision,
  });
  expect(attached.error).toBeNull();
  expect(
    (
      await owner.rpc("change_profile_work", {
        target_asset_id: workId,
        expected_revision: attached.data!,
        new_caption: "Private portfolio example",
      })
    ).error,
  ).toBeNull();
});
test.afterAll(async () => {
  if (!service) return;
  if (owner) await owner.rpc("unpublish_profile");
  if (profileId) {
    const images = await service
      .from("profile_assets")
      .select("object_path")
      .eq("profile_id", profileId);
    for (const row of images.data ?? []) imagePaths.push(row.object_path);
  }
  if (imagePaths.length)
    await service.storage
      .from("profile-images")
      .remove([...new Set(imagePaths)]);
  if (workPaths.length)
    await service.storage.from("profile-works").remove(workPaths);
  for (const id of users)
    expect((await service.auth.admin.deleteUser(id)).error).toBeNull();
});
async function login(page: Page, email: string) {
  await page.goto("/ru/login?next=%2Fru%2Fdashboard");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
}
test("account opens the owner's latest profile and offers cover editing without exposing private changes", async ({
  page,
  request,
}) => {
  await login(page, emails[0]);
  await expect(
    page.getByRole("link", { name: "Редактировать профиль", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "My latest profile", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Private saved description", { exact: true }),
  ).toBeVisible();
  // The dashboard album shows captions through its open buttons.
  await expect(
    page.getByRole("button", {
      name: "Открыть альбом: Работа 1: Private portfolio example",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator("main .account-sidebar")).toHaveCount(0);
  await expect(
    page.getByRole("main").getByText(emails[0], { exact: true }),
  ).toHaveCount(0);
  await openHeaderMenu(page);
  const menu = page.getByRole("dialog", { name: "Меню", exact: true });
  await expect(menu.getByText(emails[0], { exact: true })).toBeVisible();
  await expect(
    menu.getByRole("button", { name: "Выйти", exact: true }),
  ).toBeVisible();
  const nav = menu.getByRole("navigation", {
    name: "Разделы кабинета",
    exact: true,
  });
  await expect(
    nav.getByRole("link", { name: "Мой профиль", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    nav.getByRole("link", { name: "Сообщения", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Сообщения", exact: true }),
  ).toHaveCount(0);
  await expect(
    page
      .locator("header")
      .getByRole("link", { name: "Сообщения", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("img", { name: "Обложка профиля", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Аватар", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("button", {
        name: "Открыть альбом: Работа 1: Private portfolio example",
        exact: true,
      })
      .locator("img"),
  ).toHaveJSProperty("naturalWidth", 400);
  await page.screenshot({
    path: test.info().outputPath("account-desktop.png"),
    fullPage: true,
  });
  const publicHtml = await (await request.get(`/ru/p/${slug}`)).text();
  expect(publicHtml).toContain("Public account fixture");
  expect(publicHtml).not.toContain("Private saved description");
  expect((await request.get(`/api/work-media/${workId}`)).status()).toBe(404);
  // The owner changes the cover right on their page, without the settings.
  const replacement = await sharp({
    create: { width: 1600, height: 900, channels: 3, background: "#824f3c" },
  })
    .jpeg()
    .toBuffer();
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Изменить обложку", exact: true })
    .click();
  await (
    await chooser
  ).setFiles({
    name: "new-cover.jpg",
    mimeType: "image/jpeg",
    buffer: replacement,
  });
  await page
    .getByRole("dialog", { name: "Настроить обложку" })
    .getByRole("button", { name: "Сохранить обложку", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Настроить обложку" }),
  ).toHaveCount(0);
  await expect
    .poll(
      async () =>
        (
          await owner
            .from("profiles")
            .select("cover_asset_id")
            .eq("id", profileId)
            .single()
        ).data?.cover_asset_id ?? null,
    )
    .not.toBeNull();
  const image = (
    await owner
      .from("profiles")
      .select("cover_asset_id")
      .eq("id", profileId)
      .single()
  ).data!.cover_asset_id!;
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await expect(
    page.getByRole("img", { name: "Обложка профиля", exact: true }),
  ).toHaveAttribute("src", new RegExp(image));
  // A visible profile gets the new cover on its public page at once.
  await expect
    .poll(
      async () =>
        (
          await owner
            .from("published_profiles")
            .select("cover_asset_id")
            .eq("slug", slug)
            .single()
        ).data?.cover_asset_id,
    )
    .toBe(image);
  await openHeaderMenu(page);
  await nav.getByRole("link", { name: "Сообщения", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/messages$/);
  await expect(
    page.getByRole("heading", { name: "Сообщения", exact: true }),
  ).toBeVisible();
  await openHeaderMenu(page);
  await expect(
    nav.getByRole("link", { name: "Сообщения", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "My latest profile", exact: true }),
  ).toHaveCount(0);
});
test("client account has a useful empty profile; private profile stays isolated and mobile RTL fits", async ({
  page,
}) => {
  await login(page, emails[1]);
  await expect(
    page.getByRole("heading", {
      name: "Вы мастер или специалист?",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Создать профиль мастера", exact: true }),
  ).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain(
    "Private saved description",
  );
  expect((await page.request.get(`/api/work-media/${workId}`)).status()).toBe(
    404,
  );
  await page.goto(`/ru/dashboard?owner=${users[0]}`);
  expect(await page.locator("body").innerText()).not.toContain(
    "My latest profile",
  );
  await page.context().clearCookies();
  await login(page, emails[0]);
  await page.setViewportSize({ width: 390, height: 844 });
  await switchSiteLanguage(page, "עברית");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("link", { name: "עריכת הפרופיל", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("account-mobile-he.png"),
    fullPage: true,
  });
});
