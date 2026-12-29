import { openHeaderMenu } from "./header-helpers";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const slug = `admin-test-${randomUUID().slice(0, 8)}`;
const api = "http://127.0.0.1:54321";
const password = "Local-Admin-Tests-123!";
const ids: string[] = [];
const ownerEmail = `${slug}-owner@mesto.test`;
const moderatorEmail = `${slug}-moderator@mesto.test`;
let service: SupabaseClient<Database>;
let owner: SupabaseClient<Database>;
let profileId: string;

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    !process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")
  )
    throw new Error("Admin tests require local Supabase");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  service = createClient<Database>(
    api,
    process.env.SUPABASE_SECRET_KEY,
    options,
  );
  for (const email of [ownerEmail, moderatorEmail]) {
    const result = await service.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email,
      password,
      email_confirm: true,
    });
    if (!result.data.user)
      throw new Error("Unable to create moderation fixture");
    ids.push(result.data.user.id);
  }
  if (
    (
      await service
        .from("account_roles")
        .insert({ user_id: ids[1], role: "admin" })
    ).error
  )
    throw new Error("Unable to assign fixture role");
  owner = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  if (
    (await owner.auth.signInWithPassword({ email: ownerEmail, password })).error
  )
    throw new Error("Unable to sign in fixture owner");
  const draft = await owner
    .from("profiles")
    .insert({
      slug,
      display_name: `Мастер ${slug}`,
      description: "Public moderation fixture",
      phone: "+972501234567",
      city_code: "haifa",
      category_code: "beauty",
    })
    .select("id,revision")
    .single();
  if (!draft.data) throw new Error("Unable to create moderation profile");
  profileId = draft.data.id;
  if (
    (
      await owner.rpc("publish_profile", {
        expected_revision: draft.data.revision,
      })
    ).error
  )
    throw new Error("Unable to publish fixture");
});
test.afterAll(async () => {
  for (const id of ids)
    if ((await service.auth.admin.deleteUser(id)).error)
      throw new Error("Unable to remove moderation fixture");
});
async function login(page: Page, email: string) {
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(
    email === ownerEmail ? /\/ru\/dashboard$/ : /\/ru$/,
  );
}

test("only a protected admin can read the panel, search snapshots and access moderation controls", async ({
  page,
}) => {
  await page.goto("/ru/admin");
  await expect(page).toHaveURL(/\/ru\/login\?next=%2Fru%2Fadmin$/);
  await login(page, ownerEmail);
  const denied = await page.goto("/ru/admin");
  expect(denied?.status()).toBe(404);
  expect(
    (await owner.rpc("admin_search_profiles", { search_text: slug })).data,
  ).toEqual([]);
  expect(
    (
      await owner
        .from("account_roles")
        .insert({ user_id: ids[0], role: "admin" })
    ).error?.code,
  ).toBe("42501");
  expect(
    (
      await owner.rpc("admin_unpublish_profile", {
        target_profile_id: profileId,
      })
    ).error?.code,
  ).toBe("42501");
  await page.context().clearCookies();
  await login(page, moderatorEmail);
  await page.goto("/ru/dashboard");
  // The admin entry lives in the header menu.
  await openHeaderMenu(page);
  await page
    .getByRole("dialog", { name: "Меню", exact: true })
    .getByRole("link", { name: "Управление сайтом", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Пользователи", exact: true })
    .first()
    .click();
  // Email search finds both fixture accounts; the page name finds one.
  await page.locator('input[name="q"]').fill(slug);
  await page.getByRole("button", { name: "Найти", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(2);
  await page.getByRole("link", { name: /Без страницы/ }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText(moderatorEmail);
  await expect(
    page.getByRole("button", { name: "Создать страницу", exact: true }),
  ).toBeVisible();
  await page.goto("/ru/admin/accounts");
  await expect(page).toHaveURL(
    /\/ru\/admin\/profiles\?status=without_profile$/,
  );
  await page.goto("/ru/admin/profiles");
  await page.locator('input[name="q"]').fill(`Мастер ${slug}`);
  await page.getByRole("button", { name: "Найти", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(
    page.getByRole("heading", { name: `Мастер ${slug}`, exact: true }),
  ).toBeVisible();
  await page.goto(`/ru/admin/profiles?q=${encodeURIComponent(slug + "%")}`);
  await expect(
    page.getByText("Никого не нашли", { exact: true }),
  ).toBeVisible();
  await page.goto(`/ru/admin/profiles?q=${slug}&page=10000`);
  await expect(
    page.getByText("Никого не нашли", { exact: true }),
  ).toBeVisible();
  await page.goto(`/ru/admin/profiles?q=${slug}&status=blocked`);
  await expect(
    page.getByText("Никого не нашли", { exact: true }),
  ).toBeVisible();
  await page.goto("/ru/admin/profiles?page=0");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Проверьте",
  );
});

test("block removes public access, direct actions recheck rights and allow requires owner republishing", async ({
  page,
  browser,
  request,
}) => {
  await login(page, moderatorEmail);
  await page.goto(`/ru/admin/profiles?q=${slug}`);
  const posted = page.waitForRequest(
    (r) => r.method() === "POST" && Boolean(r.headers()["next-action"]),
  );
  await page
    .getByRole("button", { name: "Заблокировать", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Заблокировать", exact: true })
    .click();
  const actionRequest = await posted;
  await expect(page.locator(".save-toast")).toContainText(
    "Страница скрыта и заблокирована.",
  );
  expect((await request.get(`/ru/p/${slug}`)).status()).toBe(404);
  expect(await (await request.get(`/ru?q=${slug}`)).text()).not.toContain(
    `href="/ru/p/${slug}"`,
  );
  const revision = await owner
    .from("profiles")
    .select("revision")
    .eq("id", profileId)
    .single();
  expect(
    (
      await owner.rpc("publish_profile", {
        expected_revision: revision.data!.revision,
      })
    ).error?.code,
  ).toBe("42501");
  const ownerContext = await browser.newContext();
  try {
    const ownerPage = await ownerContext.newPage();
    await login(ownerPage, ownerEmail);
    await ownerPage.goto("/ru/dashboard/profile");
    await expect(
      ownerPage.getByText("Видимость профиля ограничена модератором.", {
        exact: true,
      }),
    ).toBeVisible();
    const forgedAction = actionRequest.postDataBuffer()!.toString();
    expect(forgedAction).toContain("block");
    await ownerContext.request.post("http://127.0.0.1:3000/ru/admin", {
      headers: {
        "content-type": actionRequest.headers()["content-type"],
        "next-action": actionRequest.headers()["next-action"],
        origin: "http://127.0.0.1:3000",
      },
      data: forgedAction.replaceAll("block", "allow"),
    });
    expect(
      (
        await service
          .from("profile_publications")
          .select("moderation_blocked")
          .eq("profile_id", profileId)
          .single()
      ).data?.moderation_blocked,
    ).toBe(true);
    await page.goto(`/ru/admin/profiles?status=blocked&q=${slug}`);
    await service.from("account_roles").delete().eq("user_id", ids[1]);
    await page
      .getByRole("button", { name: "Разблокировать", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: /Страница не найдена/ }),
    ).toBeVisible();
    expect(
      (
        await service
          .from("profile_publications")
          .select("moderation_blocked")
          .eq("profile_id", profileId)
          .single()
      ).data?.moderation_blocked,
    ).toBe(true);
    await service
      .from("account_roles")
      .insert({ user_id: ids[1], role: "admin" });
    await page.goto(`/he/admin/profiles?status=blocked&q=${slug}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "הסרת חסימה", exact: true }).click();
    await expect(page.locator(".save-toast")).toContainText("החסימה הוסרה");
    expect((await request.get(`/ru/p/${slug}`)).status()).toBe(404);
    await ownerPage.reload();
    await ownerPage
      .getByRole("button", { name: "Сделать профиль видимым", exact: true })
      .click();
    await expect(
      ownerPage.getByRole("link", {
        name: "Посмотреть профиль",
        exact: true,
      }),
    ).toBeVisible();
    expect((await request.get(`/ru/p/${slug}`)).status()).toBe(200);
  } finally {
    await ownerContext.close();
  }
});

test("an admin edits any specialist profile while others cannot act for its owner", async ({
  page,
  browser,
  request,
}) => {
  const ownerContext = await browser.newContext();
  try {
    const ownerPage = await ownerContext.newPage();
    await login(ownerPage, ownerEmail);
    // Owners neither open the admin editor nor act for someone else's profile.
    expect(
      (await ownerPage.goto(`/ru/admin/profiles/${profileId}/edit`))?.status(),
    ).toBe(404);
    const forged = await ownerContext.request.post(
      `http://127.0.0.1:3000/api/images?owner=${ids[1]}`,
      {
        headers: { origin: "http://127.0.0.1:3000" },
        multipart: { kind: "avatar", revision: "1" },
      },
    );
    expect(forged.status()).toBe(403);
  } finally {
    await ownerContext.close();
  }
  await login(page, moderatorEmail);
  await page.goto(`/ru/admin/profiles?q=${slug}&status=all`);
  await page.getByRole("link", { name: "Редактировать", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/ru/admin/profiles/${profileId}/edit$`),
  );
  await expect(
    page.getByRole("heading", {
      name: "Редактирование профиля специалиста",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator("#displayName")).toHaveValue(`Мастер ${slug}`);
  await page.locator("#description").fill("Описание от администратора");
  await page
    .getByRole("button", { name: "Сохранить изменения: Основное" })
    .click();
  await expect(
    page.getByText("Изменения сохранены и видны посетителям.", {
      exact: true,
    }),
  ).toBeVisible();
  const saved = await service
    .from("profiles")
    .select("description,owner_id")
    .eq("id", profileId)
    .single();
  expect(saved.data).toEqual({
    description: "Описание от администратора",
    owner_id: ids[0],
  });
  expect(
    (await service.from("profiles").select("id").eq("owner_id", ids[1])).data,
  ).toEqual([]);
  expect(await (await request.get(`/ru/p/${slug}`)).text()).toContain(
    "Описание от администратора",
  );
  await page.goto(`/ru/admin/profiles/${profileId}/edit#contacts`);
  await page.locator("#phone").fill("+972507654321");
  await page
    .getByRole("button", {
      name: "Сохранить изменения: Контакты и территория",
    })
    .click();
  await expect(
    page.getByText("Изменения сохранены и видны посетителям.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(
    (
      await service
        .from("published_profiles")
        .select("phone")
        .eq("slug", slug)
        .single()
    ).data?.phone,
  ).toBe("+972507654321");
  // Categories stay editable while a product form is open and when an extra
  // category was switched off after the specialist chose it.
  const retired = `${slug}-old`;
  expect(
    (
      await service
        .from("categories")
        .insert({ code: retired, name_ru: "Старая категория", name_he: "ישן" })
    ).error,
  ).toBeNull();
  try {
    expect(
      (
        await service
          .from("profiles")
          .update({ extra_category_codes: [retired] })
          .eq("id", profileId)
      ).error,
    ).toBeNull();
    await service
      .from("categories")
      .update({ active: false })
      .eq("code", retired);
    await page.goto(`/ru/admin/profiles/${profileId}/edit?categories#catalog`);
    await expect(
      page.locator('[data-search-select="extraCategory0"]'),
    ).toContainText("Старая категория (отключена)");
    await page
      .getByRole("button", { name: "Добавить товар", exact: true })
      .click();
    await page
      .locator('[data-search-select="categoryCode"] button')
      .first()
      .click();
    await page
      .locator('[data-search-select="categoryCode"] input[role="combobox"]')
      .fill("сантех");
    await page.getByRole("option", { name: "Сантехник", exact: true }).click();
    await expect(page.locator("#categoryCode")).toHaveValue("plumbing");
    await page
      .getByRole("button", { name: "Сохранить изменения: Работы и услуги" })
      .click();
    await expect(
      page.getByText("Изменения сохранены и видны посетителям.", {
        exact: true,
      }),
    ).toBeVisible();
    expect(
      (
        await service
          .from("published_profiles")
          .select("category_code,extra_category_codes")
          .eq("slug", slug)
          .single()
      ).data,
    ).toEqual({ category_code: "plumbing", extra_category_codes: [retired] });
    await page.getByRole("button", { name: "Отмена", exact: true }).click();
  } finally {
    await service
      .from("profiles")
      .update({ extra_category_codes: [] })
      .eq("id", profileId);
    await service.from("categories").delete().eq("code", retired);
  }
  // The admin can also hide the specialist's profile from the editor.
  await page
    .getByRole("button", { name: "Скрыть профиль", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Сделать профиль видимым", exact: true }),
  ).toBeVisible();
  expect((await request.get(`/ru/p/${slug}`)).status()).toBe(404);
});

test("an admin grants a moderator role that opens only moderation sections", async ({
  browser,
  page,
}) => {
  await login(page, moderatorEmail);
  await page.goto(`/ru/admin/profiles?q=${encodeURIComponent(ownerEmail)}`);
  const row = page.locator(".admin-user").filter({ hasText: ownerEmail });
  await row.getByRole("button", { name: "Права", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Права в управлении сайтом" }),
  ).toBeVisible();
  await dialog.getByRole("radio", { name: /Модератор/ }).check();
  await dialog.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText("Права обновлены.").first()).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(
    row.getByText("Модератор", { exact: true }).first(),
  ).toBeVisible();
  expect(
    (
      await service
        .from("account_roles")
        .select("role,granted_by")
        .eq("user_id", ids[0])
        .single()
    ).data,
  ).toEqual({ role: "moderator", granted_by: ids[1] });
  // Nobody changes their own role, so there is no button on the admin's row.
  await page.goto(`/ru/admin/profiles?q=${encodeURIComponent(moderatorEmail)}`);
  await expect(
    page
      .locator(".admin-user")
      .filter({ hasText: moderatorEmail })
      .getByRole("button", { name: "Права", exact: true }),
  ).toHaveCount(0);

  const context = await browser.newContext();
  try {
    const moderator = await context.newPage();
    await login(moderator, ownerEmail);
    await moderator.goto("/ru/admin");
    const nav = moderator.getByRole("navigation", {
      name: "Управление сайтом",
    });
    for (const name of ["Пользователи", "Новости", "Вопросы", "Лента"])
      await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    for (const name of ["Аналитика", "Категории", "Ссылки", "Команда Mesto"])
      await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(0);
    for (const path of [
      "/ru/admin/analytics",
      "/ru/admin/news/new",
      `/ru/admin/profiles/${profileId}/edit`,
    ])
      expect((await moderator.goto(path))?.status()).toBe(404);
    await moderator.goto(`/ru/admin/profiles?q=${slug}`);
    const card = moderator
      .locator(".admin-user")
      .filter({ hasText: `/p/${slug}` });
    await expect(
      card.getByRole("button", { name: "Заблокировать", exact: true }),
    ).toBeVisible();
    await expect(card.getByRole("link", { name: "Редактировать" })).toHaveCount(
      0,
    );
    await expect(card.getByRole("button", { name: "Права" })).toHaveCount(0);
  } finally {
    await context.close();
  }

  // Taking the role away closes the panel again.
  await page.goto(
    `/ru/admin/profiles?status=staff&q=${encodeURIComponent(ownerEmail)}`,
  );
  await page
    .locator(".admin-user")
    .filter({ hasText: ownerEmail })
    .getByRole("button", { name: "Права", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("radio", { name: /Без прав/ })
    .check();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
  await expect(page.getByText("Права обновлены.").first()).toBeVisible();
  expect(
    (await service.from("account_roles").select("role").eq("user_id", ids[0]))
      .data,
  ).toEqual([]);
});
