import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { CONSENT_VERSION } from "./consent-version.mjs";

process.loadEnvFile(".env.local");
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
  throw new Error("Local preview only");
const { origin } = JSON.parse(
  await readFile(
    join(homedir(), ".cache", "mesto-preview", "preview-state.json"),
    "utf8",
  ),
);
if (
  new URL(origin).protocol !== "https:" ||
  !new URL(origin).hostname.endsWith(".trycloudflare.com")
)
  throw new Error("Unexpected origin");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  options,
);
const owner = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  options,
);
const customer = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  options,
);
const slug = "preview-chat-" + randomUUID().slice(0, 8),
  password = randomUUID() + "!",
  emails = [slug + "-owner@mesto.test", slug + "-client@mesto.test"],
  ids = [];
let browser;
try {
  for (const email of emails) {
    const result = await service.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email,
      password,
      email_confirm: true,
    });
    assert.ok(result.data.user);
    ids.push(result.data.user.id);
  }
  assert.equal(
    (await owner.auth.signInWithPassword({ email: emails[0], password })).error,
    null,
  );
  assert.equal(
    (await customer.auth.signInWithPassword({ email: emails[1], password }))
      .error,
    null,
  );
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("locale", "ru");
  callback.searchParams.set("next", `/ru/messages/new?profile=${slug}`);
  const confirmation = await service.auth.admin.generateLink({
    type: "recovery",
    email: emails[1],
    options: { redirectTo: callback.toString() },
  });
  assert.equal(confirmation.error, null);
  assert.equal(
    new URL(confirmation.data.properties.action_link).searchParams.get(
      "redirect_to",
    ),
    callback.toString(),
  );
  const profile = await owner
    .from("profiles")
    .insert({
      slug,
      display_name: "Проверка переписки",
      description: "Временный профиль автоматической проверки",
      city_code: "haifa",
      category_code: "beauty",
    })
    .select("revision")
    .single();
  assert.ok(profile.data);
  assert.equal(
    (
      await owner.rpc("publish_profile", {
        expected_revision: profile.data.revision,
      })
    ).error,
    null,
  );
  browser = await chromium.launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(60_000);
  async function signIn(email, next) {
    await page.goto(origin + "/ru/login?next=" + encodeURIComponent(next));
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(page).toHaveURL(origin + next);
  }
  await page.goto(origin + "/ru/p/" + slug);
  await page.getByRole("link", { name: "Написать", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/login\?next=/);
  await page.locator("#email").fill(emails[1]);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(origin + "/ru/messages/new?profile=" + slug);
  await page
    .getByLabel("Ваше имя для мастера", { exact: true })
    .fill("Тестовый клиент");
  await page
    .getByLabel("Сообщение", { exact: true })
    .fill("Проверка HTTPS · שלום");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/messages\/[0-9a-f-]{36}$/);
  const thread = page.url().split("/").at(-1);
  await expect(page.getByRole("log")).toContainText("Проверка HTTPS");
  const payload = await (
    await page.request.get(origin + "/api/messages/" + thread)
  ).text();
  for (const email of emails) assert.ok(!payload.includes(email));
  for (const id of ids) assert.ok(!payload.includes(id));
  assert.equal((await fetch(origin + "/api/messages/" + thread)).status, 401);
  assert.equal((await owner.rpc("chat_unread_count")).data, 1);
  await page.context().clearCookies();
  await signIn(emails[0], "/ru/messages");
  await page
    .getByRole("link")
    .filter({
      has: page.getByRole("heading", { name: "Тестовый клиент", exact: true }),
    })
    .click();
  await expect(page.getByRole("log")).toContainText("Проверка HTTPS");
  await page
    .getByLabel("Сообщение", { exact: true })
    .fill("Отвечаю внутри Mesto");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("Отвечаю внутри Mesto");
  await page.context().clearCookies();
  await signIn(emails[1], "/ru/messages/" + thread);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "עברית", exact: true }).click();
  await expect(page).toHaveURL(origin + "/he/messages/" + thread);
  await expect(page.getByRole("log")).toContainText("Отвечаю внутри Mesto");
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.getByRole("button", { name: "חסימת המשתתף", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "ביטול חסימת המשתתף", exact: true }),
  ).toBeVisible();
  assert.equal(
    (
      await owner.rpc("send_chat_message", {
        target_thread: thread,
        message_body: "Blocked attempt",
        request_nonce: randomUUID(),
      })
    ).error?.code,
    "42501",
  );
  await page
    .getByRole("button", { name: "ביטול חסימת המשתתף", exact: true })
    .click();
  await expect(page.getByRole("textbox")).toBeVisible();
  assert.equal(
    (
      await owner.rpc("send_chat_message", {
        target_thread: thread,
        message_body: "Новое сообщение после разблокировки",
        request_nonce: randomUUID(),
      })
    ).error,
    null,
  );
  await expect(page.getByRole("log")).toContainText(
    "Новое сообщение после разблокировки",
    { timeout: 20_000 },
  );
  await page.bringToFront();
  await expect
    .poll(async () => (await customer.rpc("chat_unread_count")).data, {
      timeout: 15_000,
    })
    .toBe(0);
  await expect(
    page
      .getByRole("navigation", { name: "ניווט באזור האישי", exact: true })
      .getByLabel(/הודעות שלא נקראו/),
  ).toHaveCount(0, { timeout: 10_000 });
  await page.screenshot({
    path: join(homedir(), ".cache", "mesto-preview", "chat-mobile-he.png"),
    fullPage: true,
  });
  console.log(
    "Public HTTPS chat: contact/login, two participants, unread, privacy, polling, blocking and mobile RTL PASS",
  );
} finally {
  if (browser) await browser.close();
  await owner.rpc("unpublish_profile");
  for (const id of ids)
    assert.equal((await service.auth.admin.deleteUser(id)).error, null);
}
