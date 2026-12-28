// Pure formatting and delivery helpers for the site owner's Telegram alerts.
import { slugPattern } from "@/features/profiles/slug";

export type OwnerAlert = {
  id: number;
  kind: string;
  payload: unknown;
  created_at: string;
};
export type OwnerDigest = {
  day: string;
  events: Record<string, number>;
  top_profiles: { slug: string; name: string; views: number }[];
  new_chats: number;
  messages: number;
  published_profiles: number;
};
export type TelegramConfig = { token: string; chatId: string };

export function telegramConfig(
  env: Record<string, string | undefined>,
): TelegramConfig | null {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return null;
  if (!/^\d+:[\w-]{20,}$/.test(token) || !/^-?\d{1,20}$/.test(chatId))
    throw new Error("Telegram alerts are misconfigured");
  return { token, chatId };
}

const escape = (value: unknown) =>
  String(value ?? "")
    .slice(0, 200)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
const field = (payload: unknown, key: string) =>
  payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)[key]
    : undefined;
const profileLink = (origin: string, slug: unknown) =>
  typeof slug === "string" && slugPattern.test(slug)
    ? `${origin}/ru/p/${slug}`
    : null;
const time = (iso: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Jerusalem",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export function renderAlert(alert: OwnerAlert, origin: string) {
  const p = alert.payload;
  const when = `<i>${escape(time(alert.created_at))}</i>`;
  if (alert.kind === "registration")
    return `👤 <b>Новая регистрация</b>\n${escape(field(p, "email"))} (${field(p, "locale") === "he" ? "иврит" : "русский"})\n${when}`;
  if (alert.kind === "profile_published") {
    const link = profileLink(origin, field(p, "slug"));
    const category = field(p, "category");
    return [
      `✨ <b>Опубликован новый профиль</b>`,
      `${escape(field(p, "name"))}${category ? `, ${escape(category)}` : ""}`,
      link ? escape(link) : null,
      when,
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (alert.kind === "chat_started") {
    const link = profileLink(origin, field(p, "slug"));
    return [
      `💬 <b>Новый чат</b>`,
      `${escape(field(p, "customer"))} написал(а) мастеру ${escape(field(p, "professional"))}`,
      link ? escape(link) : null,
      when,
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (alert.kind === "telegram_connected") {
    const link = profileLink(origin, field(p, "slug"));
    const name = field(p, "name");
    const email = field(p, "email");
    return [
      `🔔 <b>${field(p, "master") === true ? "Мастер" : "Клиент"} подключил(а) Telegram</b>`,
      [name, email].filter(Boolean).map(escape).join(", ") || null,
      link ? escape(link) : null,
      `Всего подключено: ${Number(field(p, "total")) || 1}`,
      when,
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (alert.kind === "team_message") {
    const thread = field(p, "thread");
    const link =
      typeof thread === "string" && /^[0-9a-f-]{36}$/.test(thread)
        ? `${origin}/ru/admin/team/${thread}`
        : `${origin}/ru/admin/team`;
    return [
      `🙋 <b>Мастер написал Команде Mesto</b>: ${escape(field(p, "name"))}`,
      `«${escape(field(p, "body"))}»`,
      `Ответить: ${escape(link)}`,
      when,
    ].join("\n");
  }
  if (
    alert.kind === "question_submitted" ||
    alert.kind === "answer_submitted"
  ) {
    const id = field(
      p,
      alert.kind === "question_submitted" ? "id" : "question_id",
    );
    const link =
      typeof id === "string" && /^[0-9a-f-]{36}$/.test(id)
        ? `${origin}/ru/admin/questions${alert.kind === "answer_submitted" ? `/${id}` : ""}`
        : `${origin}/ru/admin/questions`;
    // Since 2026-12-15 items are public at once; older alerts may be pending.
    const live = field(p, "status") === "published";
    const slug = field(p, "slug");
    const locale = field(p, "locale") === "he" ? "he" : "ru";
    const publicLink =
      live && typeof slug === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
        ? `${origin}/${locale}/questions/${slug}`
        : null;
    return [
      alert.kind === "question_submitted"
        ? `❓ <b>${live ? "Новый вопрос на сайте" : "Новый вопрос на проверку"}</b> (${locale === "he" ? "иврит" : "русский"})`
        : `💡 <b>${field(p, "author") === "user" ? "Пользователь ответил на вопрос" : "Мастер ответил на вопрос"}</b>: ${escape(field(p, "name"))}`,
      escape(field(p, "title")),
      publicLink ? escape(publicLink) : null,
      live ? `Скрыть или удалить: ${escape(link)}` : escape(link),
      when,
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (alert.kind === "post_published" || alert.kind === "post_reported") {
    const slug = field(p, "slug");
    const code = field(p, "code");
    const postLink =
      typeof slug === "string" &&
      slugPattern.test(slug) &&
      typeof code === "string" &&
      /^[a-z0-9]{8}$/.test(code)
        ? `${origin}/ru/p/${slug}/posts/${code}`
        : null;
    const kinds: Record<string, string> = {
      work: "пост",
      offer: "акция",
      news: "пост",
    };
    const reasons: Record<string, string> = {
      spam: "спам",
      abuse: "оскорбления",
      stolen: "чужие фото",
      fraud: "обман",
      other: "другое",
    };
    const photos = Number(field(p, "photos")) || 0;
    const head =
      alert.kind === "post_published"
        ? `📰 <b>Пост в ленте</b> (${escape(kinds[String(field(p, "kind"))] ?? "пост")}${photos ? `, фото: ${photos}` : ""}): ${escape(field(p, "name"))}`
        : field(p, "hidden") === true
          ? `🚫 <b>Пост скрыт по жалобам</b>: ${escape(field(p, "name"))}`
          : `⚠️ <b>Жалоба на пост</b> (${escape(reasons[String(field(p, "reason"))] ?? "другое")}): ${escape(field(p, "name"))}`;
    return [
      head,
      `«${escape(field(p, "body"))}»`,
      postLink ? escape(postLink) : null,
      `Модерация: ${escape(`${origin}/ru/admin/feed${alert.kind === "post_reported" ? "?filter=reported" : ""}`)}`,
      when,
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (alert.kind === "review_published" || alert.kind === "review_reported") {
    const link = profileLink(origin, field(p, "slug"));
    const reported = alert.kind === "review_reported";
    const reasons: Record<string, string> = {
      abuse: "оскорбления",
      spam: "спам",
      false: "ложная информация",
      manipulation: "накрутка",
      personal: "персональные данные",
      other: "другое",
    };
    const body = field(p, "body");
    return [
      `${reported ? `⚠️ <b>Жалоба на отзыв</b> (${escape(reasons[String(field(p, "reason"))] ?? "другое")})` : "⭐ <b>Новый отзыв</b>"}: ${escape(field(p, "name"))}, ${Number(field(p, "rating")) || 0} из 5`,
      body ? `«${escape(body)}»` : null,
      link ? escape(`${link}?tab=reviews`) : null,
      `Модерация: ${escape(`${origin}/ru/admin/reviews${reported ? "?filter=reported" : ""}`)}`,
      when,
    ]
      .filter(Boolean)
      .join("\n");
  }
  return `🔔 ${escape(alert.kind)}\n${when}`;
}

export function renderDigest(digest: OwnerDigest, origin: string) {
  const e = (name: string) => Number(digest.events?.[name] ?? 0);
  const [year, month, day] = digest.day.split("-");
  const lines = [
    `📊 <b>Сводка за ${day}.${month}.${year}</b>`,
    "",
    `👀 Просмотры профилей: <b>${e("profile_viewed")}</b>`,
  ];
  digest.top_profiles?.forEach((profile, index) => {
    const link = profileLink(origin, profile.slug);
    const name = escape(profile.name);
    lines.push(
      `   ${index + 1}. ${link ? `<a href="${escape(link)}">${name}</a>` : name}: ${Number(profile.views)}`,
    );
  });
  lines.push(
    `📞 Клики по телефону: ${e("phone_clicked")}`,
    `🟢 Клики по WhatsApp: ${e("whatsapp_clicked")}`,
    `🔎 Поиски в каталоге: ${e("catalog_searched")}`,
    "",
    `👤 Регистрации: ${e("registration_completed")} (подтвердили почту: ${e("email_confirmed")})`,
    `✨ Новые профили: создано ${e("profile_created")}, опубликовано ${e("profile_published")}`,
    `💬 Новые чаты: ${Number(digest.new_chats ?? 0)}, сообщений: ${Number(digest.messages ?? 0)}`,
    "",
    `Всего опубликованных профилей: ${Number(digest.published_profiles ?? 0)}`,
  );
  return lines.join("\n");
}

export async function sendTelegram(config: TelegramConfig, text: string) {
  const response = await fetch(
    `https://api.telegram.org/bot${config.token}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: config.chatId,
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(10_000),
      redirect: "error",
    },
  );
  await response.body?.cancel();
  // Never log the URL: it contains the bot token.
  if (!response.ok) throw new Error(`Telegram rejected the message`);
}

// Header Telegram echoes on every webhook call. Derived from the bot token so
// no extra secret has to be configured; setWebhook uses the same value.
export async function webhookSecret(token: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`mesto-telegram-webhook:${token}`),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  )
    .join("")
    .slice(0, 48);
}

const code = (value: string) => `<code>${escape(value)}</code>`;

export type ReferralLinkRow = { name: string; code: string };
// Telegram rejects messages over 4096 characters.
const telegramLimit = 3900;

// Each link is in <code> so a tap copies it in Telegram.
export function renderLinks(origin: string, referrals: ReferralLinkRow[] = []) {
  const u = (path: string) => code(`${origin}${path}`);
  const lines = [
    "🔗 <b>Ссылки сайта</b> (нажмите на ссылку, чтобы скопировать)",
    "",
    "<b>Для мастеров</b>",
    `RU: ${u("/ru/masters")}`,
    `HE: ${u("/he/masters")}`,
    "",
    "<b>Для клиентов (главная)</b>",
    `RU: ${u("/ru")}`,
    `HE: ${u("/he")}`,
  ];
  if (referrals.length) lines.push("", "🎯 <b>Реферальные ссылки</b>");
  let length = lines.join("\n").length;
  let shown = 0;
  for (const link of referrals) {
    const block = [
      "",
      `<b>${escape(link.name)}</b>`,
      `RU: ${u(`/r/${link.code}?l=ru`)}`,
      `HE: ${u(`/r/${link.code}?l=he`)}`,
    ];
    const size = block.join("\n").length + 1;
    if (length + size > telegramLimit) break;
    lines.push(...block);
    length += size;
    shown += 1;
  }
  if (shown < referrals.length)
    lines.push("", `…и ещё ${referrals.length - shown} в админке`);
  return lines.join("\n");
}

export const helpText = [
  "👋 Я бот сайта Mesto.",
  "",
  "Сразу присылаю: новые регистрации, первые публикации профилей, новые чаты, подключения Telegram, вопросы и ответы мастеров на проверку.",
  "Каждый день в 9:00 присылаю сводку за вчера.",
  "",
  "/links — ссылки сайта и реферальные ссылки (RU и HE), копируются нажатием",
].join("\n");

/** The owner's /links command, which also lists the referral links. */
export function isOwnerLinksCommand(update: unknown, config: TelegramConfig) {
  const message = field(update, "message");
  const text = field(message, "text");
  return (
    String(field(field(message, "chat"), "id")) === config.chatId &&
    typeof text === "string" &&
    ["/links", "/ссылки"].includes(text.trim().split(/[\s@]/)[0].toLowerCase())
  );
}

export function replyToUpdate(
  update: unknown,
  config: TelegramConfig,
  origin: string,
  referrals: ReferralLinkRow[] = [],
) {
  const message = field(update, "message");
  const chat = field(message, "chat");
  const text = field(message, "text");
  if (String(field(chat, "id")) !== config.chatId || typeof text !== "string")
    return null;
  const command = text.trim().split(/[\s@]/)[0].toLowerCase();
  const body =
    command === "/links" || command === "/ссылки"
      ? renderLinks(origin, referrals)
      : command === "/start" || command === "/help"
        ? helpText
        : null;
  if (!body) return null;
  return {
    method: "sendMessage",
    chat_id: config.chatId,
    text: body,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  };
}
