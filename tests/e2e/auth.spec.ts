import {
  expectMenuEmail,
  signOutFromMenu,
  switchSiteLanguage,
} from "./header-helpers";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test("clients keep the catalog while profile owners enter their dashboard", async ({
  page,
  context,
}) => {
  if (!process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_"))
    throw new Error("Local test credentials required");
  const admin = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false } },
  );
  const email = `entry-${randomUUID()}@mesto.test`;
  const password = "Local-Entry-Password-123!";
  const fixture = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  if (!fixture.data.user) throw new Error("Unable to create entry fixture");
  const ownerId = fixture.data.user.id;
  const slug = `entry-${randomUUID().slice(0, 8)}`;
  try {
    await page.goto("/ru");
    await page
      .getByRole("link", { name: "Создать страницу", exact: true })
      .click();
    await expect(page).toHaveURL(/\/ru\/masters$/);
    await page
      .getByRole("link", { name: "Создать страницу бесплатно", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/ru\/register\?intent=specialist$/);
    await switchSiteLanguage(page, "עברית");
    await expect(page).toHaveURL(/\/he\/register\?intent=specialist$/);
    await page.goto("/ru/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(page).toHaveURL(/\/ru$/);
    await expect(page.locator("#catalog-q")).toBeVisible();
    await page.goto("/he");
    await expect(page).toHaveURL(/\/he$/);
    // Signed-in clients see the catalog without the guest intro; profile
    // creation starts from the dashboard.
    await expect(page.locator(".home-intro")).toHaveCount(0);
    await page.goto("/he/dashboard");
    await page
      .getByRole("link", { name: "יצירת פרופיל מקצועי", exact: true })
      .click();
    await expect(page).toHaveURL(/\/he\/dashboard\/profile$/);
    const draft = await admin
      .from("profiles")
      .insert({ owner_id: ownerId, slug });
    expect(draft.error).toBeNull();
    // Catalog searches stay on the home page; the bare home redirects owners.
    const search = await page.request.get("/ru?q=ignored", {
      maxRedirects: 0,
    });
    expect(search.status()).toBe(200);
    const response = await page.request.get("/ru", {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    expect(new URL(response.headers().location, response.url()).href).toBe(
      "http://127.0.0.1:3000/ru/dashboard",
    );
    expect(response.headers()["cache-control"]).toContain("no-store");
    await page.goto("/he");
    await expect(page).toHaveURL(/\/he\/dashboard$/);
    await context.clearCookies();
    await page.goto("/ru/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(page).toHaveURL(/\/ru\/dashboard$/);
    const snapshot = await admin.from("published_profiles").insert({
      slug,
      display_name: "Entry Specialist",
      description: "Public page",
      city_code: "tel-aviv",
      category_code: "beauty",
      theme_color: "#245C46",
    });
    expect(snapshot.error).toBeNull();
    const publicPage = await page.goto(`/ru/p/${slug}`);
    expect(publicPage?.status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`/ru/p/${slug}$`));
    await expect(
      page.getByRole("heading", { name: "Entry Specialist", exact: true }),
    ).toBeVisible();
    await context.clearCookies();
    await page.goto("/ru");
    await expect(page.locator("#intro-q")).toBeVisible();
  } finally {
    if ((await admin.auth.admin.deleteUser(ownerId)).error)
      throw new Error("Unable to remove entry fixture");
  }
});

test.beforeAll(() => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  ) {
    throw new Error(
      "Auth E2E only runs against disposable local Supabase and Mailpit. Run pnpm db:env first.",
    );
  }
});

async function confirmationLink(
  request: APIRequestContext,
  email: string,
  seen: Set<string>,
) {
  let messageId: string | undefined;
  await expect
    .poll(
      async () => {
        const response = await request.get(
          "http://127.0.0.1:54324/api/v1/search",
          { params: { query: `to:${email}` } },
        );
        const data: { messages: { ID: string }[] } = await response.json();
        messageId = data.messages.find((message) => !seen.has(message.ID))?.ID;
        return Boolean(messageId);
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  seen.add(messageId!);
  const response = await request.get(
    `http://127.0.0.1:54324/api/v1/message/${messageId}`,
  );
  const message: { HTML: string } = await response.json();
  const links = [...message.HTML.matchAll(/href="([^"]+)"/g)].map((match) =>
    match[1].replaceAll("&amp;", "&"),
  );
  const link = links.find((value) => value.includes("/auth/v1/verify?"));
  if (!link) throw new Error("Missing local verification link");
  const url = new URL(link);
  if (
    url.origin === "http://127.0.0.1:54321" &&
    url.pathname === "/auth/v1/verify"
  )
    return url.href;
  // A running preview rewrites Mailpit links. Verify only the exact active
  // preview origin, then keep this local suite on its loopback Auth endpoint.
  const state = await readFile(
    join(homedir(), ".cache", "mesto-preview", "preview-state.json"),
    "utf8",
  )
    .then((value) => JSON.parse(value))
    .catch(() => null);
  if (
    state?.active &&
    url.origin === state.origin &&
    url.protocol === "https:" &&
    url.hostname.endsWith(".trycloudflare.com") &&
    url.pathname === "/supabase/auth/v1/verify"
  )
    return "http://127.0.0.1:54321/auth/v1/verify" + url.search;
  throw new Error("Unexpected verification origin");
}

test("protected pages and invalid callbacks do not expose an account", async ({
  page,
  request,
}) => {
  await page.goto("/ru/dashboard");
  await expect(page).toHaveURL(/\/ru\/login$/);
  await page.goto("/he/reset-password");
  await expect(page).toHaveURL(/\/he\/login$/);
  const response = await request.get(
    "/auth/callback?locale=ru&next=https://evil.test",
    { maxRedirects: 0 },
  );
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe(
    "http://127.0.0.1:3000/ru/login?notice=invalid-link",
  );
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("a forged session cookie cannot open the dashboard", async ({
  page,
  context,
}) => {
  const id = randomUUID();
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const token = `eyJhbGciOiJub25lIn0.${Buffer.from(JSON.stringify({ sub: id, exp: expires })).toString("base64url")}.`;
  const session = {
    access_token: token,
    refresh_token: "forged",
    expires_at: expires,
    user: { id, email: "forged@mesto.test" },
  };
  await context.addCookies([
    {
      name: "sb-127-auth-token",
      value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
  await page.goto("/ru/dashboard");
  await expect(page).toHaveURL(/\/ru\/login$/);
  await expect(page.getByText("forged@mesto.test")).toHaveCount(0);
});

test("Hebrew registration asks for the password once and preserves the route when switching languages", async ({
  page,
}) => {
  await page.goto("/he/register");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page
    .getByLabel("אימייל", { exact: true })
    .fill("validation@mesto.test");
  await page.getByLabel("סיסמה", { exact: true }).fill("Long-password-123");
  await expect(page.locator("#confirmPassword")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#email")).toHaveValue("validation@mesto.test");
  await expect(page.locator("#password")).toHaveValue("");
  await switchSiteLanguage(page, "Русский");
  await expect(page).toHaveURL(/\/ru\/register$/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("registration, confirmation, login, refresh, logout and password recovery", async ({
  page,
  request,
  context,
}) => {
  const email = `e2e-${randomUUID()}@mesto.test`;
  const password = "Mesto-Password-123!";
  const newPassword = "Mesto-New-Password-456!";
  const seen = new Set<string>();
  await page.goto("/ru/register?intent=specialist");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await expect(page.locator("#confirmPassword")).toHaveCount(0);
  // Registration waits for the terms box; the newsletter box is optional.
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/register\?intent=specialist$/);
  await expect(page.locator("#consent-error")).toContainText(
    "отметьте согласие",
  );
  await expect(page.locator("#consent-terms")).toBeFocused();
  await expect(page.locator("#consent-marketing")).not.toBeChecked();
  await page.locator("#consent-terms").check();
  await page.locator("#consent-marketing").check();
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(
    /\/ru\/login\?notice=check-email&intent=specialist$/,
  );
  await expect(page.getByRole("status").first()).toContainText(
    "Мы отправили письмо на вашу почту",
  );
  await expect(page.locator("#email")).toHaveValue(email);
  const verifyLink = await confirmationLink(request, email, seen);
  await page.goto(verifyLink);
  await expect(page).toHaveURL(/\/ru\/dashboard\/profile$/);
  await page.goto("/ru/dashboard");
  await expectMenuEmail(page, email);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );

  // Keep a valid refresh token, but mark the stored access session expired.
  const sessionCookies = (await context.cookies()).filter((cookie) =>
    /^sb-.*-auth-token(?:\.\d+)?$/.test(cookie.name),
  );
  expect(sessionCookies.length).toBeGreaterThan(0);
  const value = sessionCookies
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((cookie) => cookie.value)
    .join("");
  expect(value.startsWith("base64-")).toBe(true);
  const session = JSON.parse(
    Buffer.from(value.slice(7), "base64url").toString("utf8"),
  );
  session.expires_at = 1;
  const expired = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  const baseName = sessionCookies[0].name.replace(/\.\d+$/, "");
  for (const cookie of sessionCookies)
    await context.clearCookies({ name: cookie.name });
  const chunks = expired.match(/.{1,3000}/g)!;
  await context.addCookies(
    chunks.map((chunk, index) => ({
      ...sessionCookies[0],
      name: chunks.length === 1 ? baseName : `${baseName}.${index}`,
      value: chunk,
    })),
  );
  await page.goto("/ru/dashboard");
  await expectMenuEmail(page, email);
  const refreshedValue = (await context.cookies())
    .filter((cookie) => /^sb-.*-auth-token(?:\.\d+)?$/.test(cookie.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((cookie) => cookie.value)
    .join("");
  expect(
    JSON.parse(
      Buffer.from(refreshedValue.slice(7), "base64url").toString("utf8"),
    ).expires_at,
  ).toBeGreaterThan(1);
  await signOutFromMenu(page);
  await expect(page).toHaveURL(/\/ru\/login$/);
  await page.goto("/ru/dashboard");
  await expect(page).toHaveURL(/\/ru\/login$/);

  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page.locator('form [role="status"]')).toContainText(
    "Не удалось войти",
  );
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru$/);
  await page.goto("/ru/dashboard");
  await signOutFromMenu(page);

  await page.goto("/ru/forgot-password");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page.locator('form [role="status"]')).toContainText(
    "Проверьте почту",
  );
  const recoveryLink = await confirmationLink(request, email, seen);
  await page.goto(recoveryLink);
  await expect(page).toHaveURL(/\/ru\/reset-password$/);
  await page.getByLabel("Пароль", { exact: true }).fill(newPassword);
  await page.getByLabel("Повторите пароль", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/login\?notice=password-updated$/);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page.locator('form [role="status"]')).toContainText(
    "Не удалось войти",
  );
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru$/);
  await page.goto("/ru/dashboard");
  await signOutFromMenu(page);

  // Already-used links cannot be exchanged for another session.
  await page.goto(recoveryLink);
  await expect(
    page.getByRole("heading", { name: "Личный кабинет", exact: true }),
  ).toHaveCount(0);
});

test("confirmation in another browser offers password login without claiming the link is invalid", async ({
  page,
  browser,
  request,
}) => {
  const email = `cross-browser-${randomUUID()}@mesto.test`;
  const password = "Local-Cross-Browser-123!";
  const admin = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const other = await browser.newContext();
  try {
    await page.goto("/ru/register?intent=specialist");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.locator("#consent-terms").check();
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(page).toHaveURL(/\/ru\/login\?notice=check-email/);
    const link = await confirmationLink(request, email, new Set());
    const second = await other.newPage();
    await second.goto(link);
    await expect(second).toHaveURL(
      /\/ru\/login\?notice=session-unavailable&next=/,
    );
    await expect(
      second.getByText(/Не удалось автоматически войти/),
    ).toBeVisible();
    await expect(
      second.getByText(
        "Ссылка недействительна или уже использована. Запросите новое письмо.",
        { exact: true },
      ),
    ).toHaveCount(0);
    const users = await admin.auth.admin.listUsers();
    const user = users.data.users.find((value) => value.email === email);
    expect(user?.email_confirmed_at).toBeTruthy();
    await second.locator("#email").fill(email);
    await second.locator("#password").fill(password);
    await second
      .getByRole("button", { name: "Продолжить", exact: true })
      .click();
    await expect(second).toHaveURL(/\/ru\/dashboard\/profile$/);
    // The consumed provider link must still fail, without opening a session.
    await signOutFromMenu(second);
    await second.goto(link);
    await expect(second).toHaveURL(/notice=invalid-link/);
    const recovery = await second.request.get(
      "/auth/callback?locale=he&code=untrusted&next=/he/reset-password",
      { maxRedirects: 0 },
    );
    expect(recovery.headers().location).toBe(
      "http://127.0.0.1:3000/he/login?notice=session-unavailable",
    );
    await second.goto(recovery.headers().location);
    await expect(second.getByText(/לא ניתן היה להיכנס אוטומטית/)).toBeVisible();
    await second.goto("/he/reset-password");
    await expect(second).toHaveURL(/\/he\/login$/);
  } finally {
    await other.close();
    const users = await admin.auth.admin.listUsers();
    const user = users.data.users.find((value) => value.email === email);
    if (user) {
      const result = await admin.auth.admin.deleteUser(user.id);
      expect(result.error).toBeNull();
    }
  }
});

test("Hebrew registration continues on the login page with an email notice", async ({
  page,
}) => {
  const email = `he-register-${randomUUID()}@mesto.test`;
  await page.goto("/he/register");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("Long-password-123");
  await page.locator("#consent-terms").check();
  await page.getByRole("button", { name: "המשך", exact: true }).click();
  await expect(page).toHaveURL(/\/he\/login\?notice=check-email$/);
  await expect(
    page.getByRole("heading", { name: "כניסה", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("שלחנו הודעה לכתובת האימייל שלכם")).toBeVisible();
  await expect(page.locator("#email")).toHaveValue(email);
  await expect(page.locator("#password")).toHaveValue("");
});

test("Google sign-in keeps the specialist route and needs no password", async ({
  page,
}) => {
  for (const [locale, label] of [
    ["ru", "Продолжить с Google"],
    ["he", "המשך עם Google"],
  ] as const) {
    await page.goto(`/${locale}/register?intent=specialist`);
    await expect(page.locator("#confirmPassword")).toHaveCount(0);
    // Stop at local Auth: the real Google page is not part of the test.
    const authorize = page.waitForRequest((request) =>
      request.url().startsWith("http://127.0.0.1:54321/auth/v1/authorize"),
    );
    await page.route("http://127.0.0.1:54321/auth/v1/authorize**", (route) =>
      route.fulfill({ status: 200, body: "authorize" }),
    );
    // Google waits for the same terms box as the email form.
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.locator("#consent-error")).toBeVisible();
    await page.locator("#consent-terms").check();
    await page.getByRole("button", { name: label, exact: true }).click();
    const url = new URL((await authorize).url());
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("code_challenge")).toBeTruthy();
    const redirect = new URL(url.searchParams.get("redirect_to")!);
    expect(redirect.origin + redirect.pathname).toBe(
      "http://127.0.0.1:3000/auth/callback",
    );
    expect(redirect.searchParams.get("locale")).toBe(locale);
    expect(redirect.searchParams.get("next")).toBe(
      `/${locale}/dashboard/profile`,
    );
    const choice = (await page.context().cookies()).find(
      (cookie) => cookie.name === "mesto-signup-consent",
    );
    expect(choice?.httpOnly).toBe(true);
    expect(choice?.path).toBe("/auth/callback");
    await page.context().clearCookies({ name: "mesto-signup-consent" });
    await page.unroute("http://127.0.0.1:54321/auth/v1/authorize**");
  }
});

test("accounts without consent accept the terms once and manage the newsletter", async ({
  page,
}) => {
  if (!process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_"))
    throw new Error("Local test credentials required");
  const admin = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false } },
  );
  const email = `consent-${randomUUID()}@mesto.test`;
  const password = "Local-Consent-Password-123!";
  // An account from before the consent step: no consent in its metadata.
  const fixture = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  const userId = fixture.data.user!.id;
  try {
    await page.goto("/he/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "המשך", exact: true }).click();
    await expect(page).toHaveURL(/\/he\/consent\?next=%2Fhe$/);
    await expect(
      page.getByRole("link", { name: "מדיניות הפרטיות", exact: true }),
    ).toHaveAttribute("href", "/he/privacy");
    // The dashboard sends the account back until it accepts.
    await page.goto("/he/dashboard");
    await expect(page).toHaveURL(/\/he\/consent\?next=%2Fhe%2Fdashboard$/);
    await page.getByRole("button", { name: "המשך", exact: true }).click();
    await expect(page.locator("#consent-error")).toBeVisible();
    await page.locator("#consent-terms").check();
    await page.getByRole("button", { name: "המשך", exact: true }).click();
    await expect(page).toHaveURL(/\/he\/dashboard$/);
    const rows = await admin
      .from("user_consents")
      .select("kind,granted,policy_version,source,locale")
      .eq("user_id", userId)
      .order("id");
    expect(rows.data).toEqual([
      {
        kind: "terms",
        granted: true,
        policy_version: CONSENT_VERSION,
        source: "consent_page",
        locale: "he",
      },
      {
        kind: "marketing",
        granted: false,
        policy_version: CONSENT_VERSION,
        source: "consent_page",
        locale: "he",
      },
    ]);

    await page.goto("/ru/settings#account");
    const box = page.getByLabel("Получать рассылку на почту", { exact: true });
    await expect(box).not.toBeChecked();
    await box.check();
    await page
      .locator("section", { has: box })
      .getByRole("button", { name: "Сохранить", exact: true })
      .click();
    await expect(page.getByText("Вы подписаны на рассылку.")).toBeVisible();
    await page.reload();
    await expect(
      page.getByLabel("Получать рассылку на почту", { exact: true }),
    ).toBeChecked();
  } finally {
    await admin.auth.admin.deleteUser(userId);
  }
});
