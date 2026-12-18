import { switchSiteLanguage, returnFromSettings } from "./header-helpers";
import { randomUUID } from "node:crypto";
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";
test.describe.configure({ mode: "serial" });
const api = "http://127.0.0.1:54321";
const slug = "chat-" + randomUUID().slice(0, 8);
const password = "Local-Chat-12345!";
const emails = [
  `owner-${slug}@mesto.test`,
  `client-${slug}@mesto.test`,
  `other-${slug}@mesto.test`,
];
let service: SupabaseClient<Database>;
let owner: SupabaseClient<Database>;
let customer: SupabaseClient<Database>;
let outsider: SupabaseClient<Database>;
const users: string[] = [];
let threadId: string;
test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  )
    throw new Error("Only local messaging fixtures are allowed");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  service = createClient<Database>(
    api,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  const clients: SupabaseClient<Database>[] = [];
  for (const email of emails) {
    const user = await service.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email,
      password,
      email_confirm: true,
    });
    if (!user.data.user) throw new Error("Unable to create chat fixture");
    users.push(user.data.user.id);
    const client = createClient<Database>(
      api,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      options,
    );
    if ((await client.auth.signInWithPassword({ email, password })).error)
      throw new Error("Unable to sign in chat fixture");
    clients.push(client);
  }
  [owner, customer, outsider] = clients;
  const profile = await owner
    .from("profiles")
    .insert({
      slug,
      display_name: "Chat Specialist",
      description: "Test services",
      city_code: "haifa",
      category_code: "beauty",
      phone: "+972501234567",
      whatsapp: "+972501234567",
    })
    .select("revision")
    .single();
  if (!profile.data) throw new Error("Profile fixture unavailable");
  expect(
    (
      await owner.rpc("publish_profile", {
        expected_revision: profile.data.revision,
      })
    ).error,
  ).toBeNull();
  // Publishing greets the master from «Команда Mesto»; read it so the unread
  // counts below only reflect the customer conversation.
  const team = await owner
    .from("chat_threads")
    .select("id, last_message_id")
    .eq("team", true)
    .single();
  expect(team.data?.last_message_id).toBeTruthy();
  expect(
    (
      await owner.rpc("mark_chat_read", {
        target_thread: team.data!.id,
        message_id: team.data!.last_message_id!,
      })
    ).error,
  ).toBeNull();
  expect((await owner.rpc("chat_unread_count")).data).toBe(0);
});
test.afterAll(async () => {
  if (!service) return;
  for (const id of users)
    expect((await service.auth.admin.deleteUser(id)).error).toBeNull();
});
async function login(page: Page, email: string, next = "/ru/messages") {
  await page.goto(`/ru/login?next=${encodeURIComponent(next)}`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(next.replaceAll("?", "\\?")));
}
test("profile contact returns after login, keeps phone/WhatsApp and starts one private escaped conversation", async ({
  page,
  request,
}) => {
  await page.goto(`/ru/p/${slug}`);
  await expect(page.locator('a[href="tel:+972501234567"]')).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Написать в WhatsApp", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Написать", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/login\?next=/);
  await switchSiteLanguage(page, "עברית");
  await expect(page).toHaveURL(/\/he\/login\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe(
    `/he/messages/new?profile=${slug}`,
  );
  await switchSiteLanguage(page, "Русский");
  await expect(page).toHaveURL(/\/ru\/login\?next=/);
  await page.locator("#email").fill(emails[1]);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/ru/messages/new\\?profile=${slug}`),
  );
  await expect(
    page.getByText("Имя сохранится в настройках аккаунта", { exact: false }),
  ).toBeVisible();
  await page
    .getByLabel("Ваше имя для мастера", { exact: true })
    .fill("Тестовый клиент");
  await page
    .getByLabel("Сообщение", { exact: true })
    .fill("Здравствуйте! שלום <script>window.chatPwned=true</script>");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/messages\/[0-9a-f-]{36}$/);
  threadId = page.url().split("/").at(-1)!;
  // The typed name became the account name, so the next chat skips the field.
  await expect
    .poll(
      async () =>
        (await customer.from("account_identities").select("display_name"))
          .data?.[0]?.display_name,
    )
    .toBe("Тестовый клиент");
  const initialResponse = await page.request.get(`/api/messages/${threadId}`);
  expect(initialResponse.status()).toBe(200);
  expect((await initialResponse.json()).messages).toHaveLength(1);
  await expect(page.getByRole("log")).toContainText(
    "<script>window.chatPwned=true</script>",
  );
  expect(await page.evaluate(() => Object.hasOwn(window, "chatPwned"))).toBe(
    false,
  );
  const payload = await (
    await page.request.get(`/api/messages/${threadId}`)
  ).text();
  for (const email of emails) expect(payload).not.toContain(email);
  expect(payload).not.toContain(users[0]);
  expect((await request.get(`/api/messages/${threadId}`)).status()).toBe(401);
  expect((await outsider.from("chat_messages").select("id")).data).toEqual([]);
  await page.goto(`/ru/messages/new?profile=${slug}`);
  await expect(page).toHaveURL(new RegExp(`/ru/messages/${threadId}$`));
  expect((await customer.from("chat_threads").select("id")).data).toHaveLength(
    1,
  );
});
test("unread inbox, replies, mobile RTL, blocking and independent unblock work for both participants", async ({
  browser,
  page,
}) => {
  let ownerContext: BrowserContext | undefined;
  try {
    expect((await owner.rpc("chat_unread_count")).data).toBe(1);
    ownerContext = await browser.newContext();
    const master = await ownerContext.newPage();
    await login(master, emails[0]);
    await expect(
      master.getByRole("heading", { name: "Тестовый клиент", exact: true }),
    ).toBeVisible();
    await master
      .getByRole("link")
      .filter({
        has: master.getByRole("heading", {
          name: "Тестовый клиент",
          exact: true,
        }),
      })
      .click();
    await master.bringToFront();
    await expect(master.getByRole("log")).toContainText("Здравствуйте!");
    await expect
      .poll(async () => (await owner.rpc("chat_unread_count")).data)
      .toBe(0);
    await expect(
      master
        .getByRole("complementary", { name: "Диалоги", exact: true })
        .getByLabel(/Непрочитанные сообщения/),
    ).toHaveCount(0, { timeout: 10_000 });
    await master
      .getByLabel("Сообщение", { exact: true })
      .fill("Да, могу помочь завтра.");
    await master
      .getByRole("button", { name: "Отправить", exact: true })
      .click();
    await expect(master.getByRole("log")).toContainText(
      "Да, могу помочь завтра.",
    );
    expect((await customer.rpc("chat_unread_count")).data).toBe(1);
    await login(page, emails[1], `/ru/messages/${threadId}`);
    await page.setViewportSize({ width: 390, height: 844 });
    // Site settings are no longer in the conversation menu; open them directly.
    await page.goto(
      `/ru/settings?${new URLSearchParams({ next: `/ru/messages/${threadId}` })}`,
    );
    await page.getByRole("link", { name: "עברית", exact: true }).click();
    // Wait for the switch itself; leaving at once can return before it lands.
    await expect(page.locator("html")).toHaveAttribute("lang", "he");
    await returnFromSettings(page);
    await page.bringToFront();
    await expect(page.getByRole("log")).toContainText(
      "Да, могу помочь завтра.",
    );
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await master.getByLabel("Действия с диалогом", { exact: true }).click();
    await master
      .getByRole("button", { name: "Заблокировать собеседника", exact: true })
      .click();
    // The menu stays open until the block request finishes; reopening it
    // earlier toggles it shut, so wait for the composer to disappear first.
    await expect(
      master.getByRole("textbox", { name: "Сообщение", exact: true }),
    ).toHaveCount(0);
    await master.getByLabel("Действия с диалогом", { exact: true }).click();
    await expect(
      master.getByRole("button", {
        name: "Разблокировать собеседника",
        exact: true,
      }),
    ).toBeVisible();
    const denied = await page.request.post(`/api/messages/${threadId}`, {
      headers: { origin: "http://127.0.0.1:3000" },
      data: { intent: "send", text: "Blocked attempt", nonce: randomUUID() },
    });
    expect(denied.status()).toBe(403);
    await page.bringToFront();
    await expect(
      page.getByText("המשתתף הגביל את השיחה.", { exact: false }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole("textbox", { name: "הודעה", exact: true }),
    ).toHaveCount(0);
    await master
      .getByRole("button", { name: "Разблокировать собеседника", exact: true })
      .click();
    await page.bringToFront();
    await expect(
      page.getByRole("textbox", { name: "הודעה", exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("פעולות בשיחה", { exact: true }).click();
    await page
      .getByRole("button", { name: "חסימת המשתתף", exact: true })
      .click();
    await expect(
      page.getByRole("textbox", { name: "הודעה", exact: true }),
    ).toHaveCount(0);
    await page.getByLabel("פעולות בשיחה", { exact: true }).click();
    await expect(
      page.getByRole("button", { name: "ביטול חסימת המשתתף", exact: true }),
    ).toBeVisible();
    expect(
      (
        await owner.rpc("send_chat_message", {
          target_thread: threadId,
          message_body: "Owner blocked",
          request_nonce: randomUUID(),
        })
      ).error?.code,
    ).toBe("42501");
    await page
      .getByRole("button", { name: "ביטול חסימת המשתתף", exact: true })
      .click();
  } finally {
    await ownerContext?.close();
  }
});
test("third parties, forged identities, oversized/foreign requests and spam cannot bypass server checks", async ({
  page,
  request,
}) => {
  await login(page, emails[2]);
  expect((await page.request.get(`/api/messages/${threadId}`)).status()).toBe(
    404,
  );
  await page.goto(`/ru/messages/${threadId}`);
  await expect(page.getByText(/404/)).toBeVisible();
  const post = (data: unknown, origin = "http://127.0.0.1:3000") =>
    page.request.post(`/api/messages/${threadId}`, {
      headers: { origin },
      data,
    });
  expect(
    (
      await post({ intent: "send", text: "Attack", nonce: randomUUID() })
    ).status(),
  ).toBe(403);
  expect(
    (
      await post({
        intent: "send",
        text: "Attack",
        nonce: randomUUID(),
        sender_id: users[0],
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await post(
        { intent: "send", text: "Attack", nonce: randomUUID() },
        "https://untrusted.test",
      )
    ).status(),
  ).toBe(403);
  expect(
    (
      await post({
        intent: "send",
        text: "x".repeat(20_000),
        nonce: randomUUID(),
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/messages", {
        headers: { origin: "http://127.0.0.1:3000" },
        data: {},
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await outsider.from("chat_messages").insert({
        thread_id: threadId,
        sender_id: users[0],
        nonce: randomUUID(),
        body: "Spoof",
      })
    ).error?.code,
  ).toBe("42501");
  let limited = false;
  for (let i = 0; i < 12; i++) {
    const sent = await customer.rpc("send_chat_message", {
      target_thread: threadId,
      message_body: "Rate fixture",
      request_nonce: randomUUID(),
    });
    if (sent.error) {
      expect(sent.error.code).toBe("P0001");
      limited = true;
      break;
    }
  }
  expect(limited).toBe(true);
});
