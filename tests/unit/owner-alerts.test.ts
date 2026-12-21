import { afterEach, expect, it, vi } from "vitest";
import {
  renderAlert,
  renderDigest,
  sendTelegram,
  telegramConfig,
} from "@/features/owner-alerts/telegram";
import { browserEventSchema } from "@/features/analytics/schema";

afterEach(() => vi.unstubAllGlobals());
const origin = "https://mesto.test";

it("stays off without a token and rejects malformed configuration", () => {
  expect(telegramConfig({})).toBeNull();
  expect(() =>
    telegramConfig({ TELEGRAM_BOT_TOKEN: "x", TELEGRAM_CHAT_ID: "1" }),
  ).toThrow();
  expect(
    telegramConfig({
      TELEGRAM_BOT_TOKEN: "123:abcdefghijklmnopqrstuvwxyz",
      TELEGRAM_CHAT_ID: " 42 ",
    }),
  ).toEqual({ token: "123:abcdefghijklmnopqrstuvwxyz", chatId: "42" });
});

it("escapes user text and links new profiles", () => {
  const text = renderAlert(
    {
      id: 1,
      kind: "profile_published",
      payload: { slug: "anna-nails", name: "<b>Anna</b>", category: "Beauty" },
      created_at: "2026-11-25T10:00:00Z",
    },
    origin,
  );
  expect(text).toContain("&lt;b&gt;Anna&lt;/b&gt;, Beauty");
  expect(text).toContain("https://mesto.test/ru/p/anna-nails");
  expect(text).toContain("12:00");
  const chat = renderAlert(
    {
      id: 2,
      kind: "chat_started",
      payload: { customer: "Buyer", professional: "Anna", slug: "../x" },
      created_at: "2026-11-25T10:00:00Z",
    },
    origin,
  );
  expect(chat).toContain("Buyer");
  expect(chat).not.toContain("/p/");
});

it("links questions and answers to the review page", () => {
  const question = renderAlert(
    {
      id: 3,
      kind: "question_submitted",
      payload: {
        id: "a9000000-0000-4000-8000-000000000001",
        title: "<i>Сколько стоит</i>",
        locale: "he",
      },
      created_at: "2026-11-25T10:00:00Z",
    },
    origin,
  );
  expect(question).toContain("&lt;i&gt;Сколько стоит&lt;/i&gt;");
  expect(question).toContain("иврит");
  expect(question).toContain("https://mesto.test/ru/admin/questions");
  expect(question).toContain("на проверку");
  // Since instant publishing the alert links the public question too.
  const live = renderAlert(
    {
      id: 5,
      kind: "question_submitted",
      payload: {
        id: "a9000000-0000-4000-8000-000000000001",
        title: "Сколько стоит маникюр?",
        locale: "ru",
        slug: "skolko-stoit-manikyur",
        status: "published",
      },
      created_at: "2026-12-15T10:00:00Z",
    },
    origin,
  );
  expect(live).toContain("Новый вопрос на сайте");
  expect(live).toContain(
    "https://mesto.test/ru/questions/skolko-stoit-manikyur",
  );
  expect(live).toContain(
    "Скрыть или удалить: https://mesto.test/ru/admin/questions",
  );
  const answer = renderAlert(
    {
      id: 4,
      kind: "answer_submitted",
      payload: {
        question_id: "a9000000-0000-4000-8000-000000000001",
        title: "Q",
        name: "Anna",
      },
      created_at: "2026-11-25T10:00:00Z",
    },
    origin,
  );
  expect(answer).toContain("Anna");
  expect(answer).toContain(
    "/ru/admin/questions/a9000000-0000-4000-8000-000000000001",
  );
});

it("summarises a day with top profiles", () => {
  const text = renderDigest(
    {
      day: "2026-11-24",
      events: { profile_viewed: 12, phone_clicked: 2 },
      top_profiles: [{ slug: "anna-nails", name: "Anna", views: 7 }],
      new_chats: 1,
      messages: 3,
      published_profiles: 9,
    },
    origin,
  );
  expect(text).toContain("24.11.2026");
  expect(text).toContain("<b>12</b>");
  expect(text).toContain(
    '<a href="https://mesto.test/ru/p/anna-nails">Anna</a>: 7',
  );
  expect(text).toContain("Клики по WhatsApp: 0");
});

it("sends HTML to the configured chat and hides the token on failure", async () => {
  let body: unknown;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    body = JSON.parse(String(init.body));
    return new Response("{}", { status: 401 });
  });
  const config = { token: "123:secret_token_value_123456", chatId: "42" };
  const error = await sendTelegram(config, "hi").catch((e: Error) => e);
  expect(body).toMatchObject({ chat_id: "42", text: "hi", parse_mode: "HTML" });
  expect(String(error)).not.toContain("secret_token");
});

it("accepts only a slug for profile views and contact clicks", () => {
  expect(
    browserEventSchema.safeParse({
      event: "profile_viewed",
      locale: "ru",
      profile: "anna-nails",
    }).success,
  ).toBe(true);
  expect(
    browserEventSchema.safeParse({
      event: "phone_clicked",
      locale: "ru",
      profile: "anna-nails",
    }).success,
  ).toBe(true);
  expect(
    browserEventSchema.safeParse({
      event: "registration_started",
      locale: "ru",
      profile: "anna-nails",
    }).success,
  ).toBe(false);
  expect(
    browserEventSchema.safeParse({
      event: "profile_viewed",
      locale: "ru",
      profile: "Anna Nails!",
    }).success,
  ).toBe(false);
});

it("answers /links only for the owner chat, with tappable code links", async () => {
  const { replyToUpdate, webhookSecret } =
    await import("@/features/owner-alerts/telegram");
  const config = { token: "123:abcdefghijklmnopqrstuvwxyz", chatId: "42" };
  const update = (id: number, text: string) => ({
    message: { chat: { id }, text },
  });
  const reply = replyToUpdate(update(42, "/links"), config, origin);
  expect(reply?.chat_id).toBe("42");
  expect(reply?.text).toContain("<code>https://mesto.test/ru/masters</code>");
  expect(reply?.text).toContain("<code>https://mesto.test/he</code>");
  expect(reply?.text).not.toContain("/login");
  expect(
    replyToUpdate(update(42, "/links@mesto_il_bot"), config, origin),
  ).not.toBeNull();
  expect(replyToUpdate(update(7, "/links"), config, origin)).toBeNull();
  expect(replyToUpdate(update(42, "hello"), config, origin)).toBeNull();
  expect(replyToUpdate(update(42, "/start"), config, origin)?.text).toContain(
    "/links",
  );
  const withReferrals = replyToUpdate(update(42, "/links"), config, origin, [
    { name: "Менеджер <Аня>", code: "x2tz6r" },
  ]);
  expect(withReferrals?.text).toContain("<b>Менеджер &lt;Аня&gt;</b>");
  expect(withReferrals?.text).toContain(
    "RU: <code>https://mesto.test/r/x2tz6r?l=ru</code>",
  );
  expect(withReferrals?.text).toContain(
    "HE: <code>https://mesto.test/r/x2tz6r?l=he</code>",
  );
  expect(reply?.text).not.toContain("Реферальные");
  const { isOwnerLinksCommand, renderLinks } =
    await import("@/features/owner-alerts/telegram");
  expect(isOwnerLinksCommand(update(42, "/links"), config)).toBe(true);
  expect(isOwnerLinksCommand(update(7, "/links"), config)).toBe(false);
  expect(isOwnerLinksCommand(update(42, "/start"), config)).toBe(false);
  const many = Array.from({ length: 40 }, (_, i) => ({
    name: "Длинное название ссылки менеджера ".repeat(3).slice(0, 100),
    code: `code${i}x`,
  }));
  const long = renderLinks(origin, many);
  expect(long.length).toBeLessThan(4096);
  expect(long).toMatch(/ещё \d+ в админке/);
  const secret = await webhookSecret(config.token);
  expect(secret).toMatch(/^[0-9a-f]{48}$/);
  expect(secret).not.toContain("abcdefghij");
});

it("links feed posts and reports to the post and moderation", () => {
  const published = renderAlert(
    {
      id: 7,
      kind: "post_published",
      payload: {
        name: "Анна <b>",
        slug: "anna-nails",
        code: "ab12cd34",
        kind: "work",
        body: "Новый маникюр",
        photos: 2,
      },
      created_at: "2026-12-20T10:00:00Z",
    },
    origin,
  );
  expect(published).toContain("Пост в ленте</b> (пост, фото: 2)");
  expect(published).toContain("Анна &lt;b&gt;");
  expect(published).toContain(`${origin}/ru/p/anna-nails/posts/ab12cd34`);
  const reported = renderAlert(
    {
      id: 8,
      kind: "post_reported",
      payload: {
        name: "Анна",
        slug: "anna-nails",
        code: "bad/code",
        reason: "stolen",
        body: "x",
        hidden: false,
      },
      created_at: "2026-12-20T10:00:00Z",
    },
    origin,
  );
  expect(reported).toContain("Жалоба на пост</b> (чужие фото)");
  expect(reported).not.toContain("/posts/");
  expect(reported).toContain("/ru/admin/feed?filter=reported");
});

it("tells the owner who connected Telegram", () => {
  const alert = (payload: unknown) =>
    renderAlert(
      {
        id: 9,
        kind: "telegram_connected",
        payload,
        created_at: "2026-12-21T10:00:00Z",
      },
      origin,
    );
  const master = alert({
    name: "Анна <b>",
    email: "anna@mesto.test",
    master: true,
    slug: "anna-nails",
    total: 4,
  });
  expect(master).toContain("Мастер подключил(а) Telegram");
  expect(master).toContain("Анна &lt;b&gt;, anna@mesto.test");
  expect(master).toContain(`${origin}/ru/p/anna-nails`);
  expect(master).toContain("Всего подключено: 4");
  const client = alert({
    name: null,
    email: "client@mesto.test",
    master: false,
    slug: null,
    total: 1,
  });
  expect(client).toContain(
    "Клиент подключил(а) Telegram</b>\nclient@mesto.test",
  );
  expect(client).not.toContain("/p/");
});
