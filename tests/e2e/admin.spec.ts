import { openHeaderMenu } from "./header-helpers";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";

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
  await expect(page).toHaveURL(/\/ru\/login$/);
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
    .getByRole("link", { name: "Профили", exact: true })
    .first()
    .click();
  await page.locator('input[name="q"]').fill(slug);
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
    page.getByText("Профили не найдены", { exact: true }),
  ).toBeVisible();
  await page.goto(`/ru/admin/profiles?q=${slug}&page=10000`);
  await expect(
    page.getByText("Профили не найдены", { exact: true }),
  ).toBeVisible();
  await page.goto(`/ru/admin/profiles?q=${slug}&status=blocked`);
  await expect(
    page.getByText("Профили не найдены", { exact: true }),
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
    .getByRole("button", {
      name: "Скрыть профиль и заблокировать",
      exact: true,
    })
    .click();
  const actionRequest = await posted;
  await expect(page.getByRole("status")).toContainText(
    "Профиль скрыт и заблокирован.",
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
      .getByRole("button", { name: "Разрешить видимость", exact: true })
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
    await page
      .getByRole("button", { name: "אישור נראות מחדש", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("החסימה הוסרה");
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
