// Pure helpers for people's own Telegram notices about new messages.

export function botToken(env: Record<string, string | undefined>) {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  return token && /^\d+:[\w-]{20,}$/.test(token) ? token : null;
}

export function botUsername(env: Record<string, string | undefined>) {
  const name = env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  return name && /^[A-Za-z0-9_]{5,32}$/.test(name) ? name : "mesto_il_bot";
}

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export type MessageNotice = {
  id: number;
  chat_id: number;
  thread_id: string;
  sender_name: string | null;
  body: string | null;
  locale: string;
};

export function renderMessageNotice(notice: MessageNotice, origin: string) {
  const he = notice.locale === "he";
  const name = escape((notice.sender_name ?? "").slice(0, 80));
  const body = notice.body ? escape(notice.body.slice(0, 160)) : "";
  const link = `${origin}/${he ? "he" : "ru"}/messages/${notice.thread_id}`;
  return [
    he
      ? `💬 הודעה חדשה ב־Mesto${name ? ` מ־<b>${name}</b>` : ""}`
      : `💬 Новое сообщение на Mesto${name ? ` от <b>${name}</b>` : ""}`,
    body && `«${body}»`,
    link,
  ]
    .filter(Boolean)
    .join("\n");
}

export type QuestionNotice = {
  notice_ids: number[];
  chat_id: number;
  locale: string;
  questions: unknown;
};

/** New visitor questions in the master's categories, one message for all. */
export function renderQuestionNotice(notice: QuestionNotice, origin: string) {
  const he = notice.locale === "he";
  const base = `${origin}/${he ? "he" : "ru"}/questions`;
  const rows = (Array.isArray(notice.questions) ? notice.questions : []).filter(
    (row): row is { slug: string; title: string } =>
      typeof row?.slug === "string" && typeof row?.title === "string",
  );
  if (!rows.length) return null;
  const shown = rows.slice(0, 3);
  const more = rows.length - shown.length;
  const title = he
    ? rows.length === 1
      ? "❓ שאלה חדשה בתחום שלכם"
      : "❓ שאלות חדשות בתחום שלכם"
    : rows.length === 1
      ? "❓ Новый вопрос по вашей теме"
      : "❓ Новые вопросы по вашей теме";
  return [
    title,
    ...shown.map(
      (row) => `<b>${escape(row.title.slice(0, 200))}</b>\n${base}/${row.slug}`,
    ),
    more > 0 && (he ? `ועוד ${more}: ${base}` : `И ещё ${more}: ${base}`),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** A new review for the master, or the master's reply for its author. */
export type ReviewNotice = {
  id: number;
  kind: string;
  chat_id: number;
  locale: string;
  slug: string;
  master_name: string;
  author_name: string | null;
  rating: number;
  body: string;
};

export function renderReviewNotice(notice: ReviewNotice, origin: string) {
  const he = notice.locale === "he";
  const body = notice.body ? escape(notice.body.slice(0, 300)) : "";
  const master = escape(notice.master_name.slice(0, 80));
  const author = escape((notice.author_name ?? "").slice(0, 80));
  return [
    notice.kind === "reply"
      ? he
        ? `💬 <b>${master}</b> הגיב לביקורת שלך ב־Mesto`
        : `💬 <b>${master}</b>: ответ на ваш отзыв на Mesto`
      : he
        ? `⭐ ביקורת חדשה בדף שלך ב־Mesto: ${notice.rating} מתוך 5${author ? ` (${author})` : ""}`
        : `⭐ Новый отзыв на вашей странице Mesto: ${notice.rating} из 5${author ? ` (${author})` : ""}`,
    body && `«${body}»`,
    `${origin}/${he ? "he" : "ru"}/p/${notice.slug}?tab=reviews`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** The bot's answers to /start <token> and /stop in a person's chat. */
export const linkReplies = {
  linked:
    "✅ Готово! Уведомления о новых сообщениях на Mesto будут приходить сюда. Отключить: /stop\n\n✅ מעכשיו התראות על הודעות חדשות ב־Mesto יגיעו לכאן. לביטול: /stop",
  invalid:
    "Ссылка устарела. Откройте настройки на сайте и нажмите «Подключить Telegram» ещё раз.\n\nהקישור פג תוקף. פתחו את ההגדרות באתר ולחצו שוב על „חיבור Telegram”.",
  stopped:
    "Уведомления отключены. Включить снова можно в настройках на сайте.\n\nההתראות בוטלו. אפשר להפעיל שוב בהגדרות באתר.",
};

/** Reads `/start <32 hex>` or `/stop` from a message text. */
export function linkCommand(
  text: string,
): { kind: "start"; token: string } | { kind: "stop" } | null {
  const parts = text.trim().split(/\s+/);
  const command = parts[0]?.split("@")[0].toLowerCase();
  if (command === "/start" && parts[1] && /^[0-9a-f]{32}$/.test(parts[1]))
    return { kind: "start", token: parts[1] };
  if (command === "/stop") return { kind: "stop" };
  return null;
}
