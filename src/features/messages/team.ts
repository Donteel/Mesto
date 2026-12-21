import { z } from "zod";
import type { Locale } from "@/i18n/config";

// «Команда Mesto»: the site's own conversation with every master. The
// welcome and the weekly report arrive there as cards; texts live here so
// the chat and the weekly email say exactly the same thing.

export const teamAvatar = "/icons/mesto-team.svg";

const count = z.coerce.number().int().min(0).max(1e9);
const welcomeCard = z.object({
  kind: z.literal("welcome"),
  name: z.string().max(80),
  slug: z.string().max(60),
});
export const weeklyStatsSchema = z.object({
  week_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  views: count,
  prev_views: count,
  catalog: count,
  prev_catalog: count,
  whatsapp: count,
  phone: count,
  demand: count,
  category_ru: z.string().max(200),
  category_he: z.string().max(200),
  slug: z.string().max(60),
  name: z.string().max(80),
  facts: z.object({
    works: count,
    products: count,
    avatar: z.boolean(),
    hours: z.boolean(),
    description: count,
    whatsapp: z.boolean(),
  }),
});
const weeklyCard = weeklyStatsSchema.extend({ kind: z.literal("weekly") });
export const teamCardSchema = z.discriminatedUnion("kind", [
  welcomeCard,
  weeklyCard,
]);
export type TeamCard = z.infer<typeof teamCardSchema>;
export type WeeklyStats = z.infer<typeof weeklyStatsSchema>;

export const teamMessages = {
  ru: {
    name: "Команда Mesto",
    subtitle: "Официальные сообщения сайта",
    verified: "Официальный аккаунт Mesto",
    welcomeHi: "Здравствуйте! Это Команда Mesto 👋",
    welcomeBody: (name: string) =>
      `Мы видим вашу страницу «${name}». Она уже в каталоге, и клиенты могут вас найти.`,
    tipsTitle: "3 совета, чтобы клиенты находили вас чаще:",
    tips: [
      "Добавьте хотя бы 6 фото работ. Клиенты выбирают глазами.",
      "Укажите районы и часы работы. Так вы попадёте в поиск по своему городу.",
      "Поделитесь ссылкой на страницу в статусе WhatsApp и с постоянными клиентами.",
    ],
    help: "Нужна помощь с заполнением? Просто ответьте здесь, мы поможем.",
    openPage: "Открыть мою страницу",
    improve: "Улучшить страницу",
    weekTitle: "Ваша неделя на Mesto",
    catalog: "Показы в каталоге и поиске",
    views: "Открыли вашу страницу",
    whatsapp: "Нажали WhatsApp",
    phone: "Нажали «Позвонить»",
    vsLastWeek: (delta: number) =>
      `${delta > 0 ? "+" : "−"}${Math.abs(delta)} к прошлой неделе`,
    demandLabel: "Спрос рядом с вами",
    demand: (category: string, count: number) =>
      `Специалистов в категории «${category}» в ваших районах искали в каталоге ${count} ${plural(count, "раз", "раза", "раз")}.`,
    tipLabel: "Совет недели",
    honest:
      "Цифры честные: только реальные посетители, без ботов. Ваши собственные заходы на страницу не считаются.",
  },
  he: {
    name: "צוות Mesto",
    subtitle: "הודעות רשמיות של האתר",
    verified: "החשבון הרשמי של Mesto",
    welcomeHi: "שלום! כאן צוות Mesto 👋",
    welcomeBody: (name: string) =>
      `ראינו את הדף שלך «${name}». הוא כבר בקטלוג, ולקוחות יכולים למצוא אותך.`,
    tipsTitle: "3 טיפים כדי שלקוחות ימצאו אותך יותר:",
    tips: [
      "הוסיפו לפחות 6 תמונות של עבודות. לקוחות בוחרים לפי מה שהם רואים.",
      "ציינו אזורי שירות ושעות פעילות. כך תופיעו בחיפוש לפי עיר.",
      "שתפו את הקישור לדף בסטטוס בוואטסאפ ועם לקוחות קבועים.",
    ],
    help: "צריכים עזרה במילוי הדף? פשוט ענו כאן ונעזור.",
    openPage: "לדף שלי",
    improve: "לשיפור הדף",
    weekTitle: "השבוע שלך ב-Mesto",
    catalog: "הופעות בקטלוג ובחיפוש",
    views: "צפו בדף שלך",
    whatsapp: "לחצו על וואטסאפ",
    phone: "לחצו על «התקשרות»",
    vsLastWeek: (delta: number) =>
      `\u200e${delta > 0 ? "+" : "−"}${Math.abs(delta)} לעומת שבוע שעבר`,
    demandLabel: "ביקוש באזור שלך",
    demand: (category: string, count: number) =>
      `חיפשו בקטלוג אנשי מקצוע בקטגוריה «${category}» באזורים שלך ${count} פעמים.`,
    tipLabel: "טיפ השבוע",
    honest:
      "המספרים אמיתיים: רק מבקרים אמיתיים, בלי בוטים. הכניסות שלך לדף לא נספרות.",
  },
} as const;

function plural(n: number, one: string, few: string, many: string) {
  const ten = n % 10,
    hundred = n % 100;
  if (ten === 1 && hundred !== 11) return one;
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return few;
  return many;
}

const tipTexts = {
  ru: {
    avatar:
      "Добавьте своё фото или логотип. Страницы с лицом вызывают больше доверия.",
    works: (n: number) =>
      n === 0
        ? "Добавьте фото своих работ. Клиенты выбирают глазами."
        : `У вас ${n} фото работ. Добавьте ещё, чтобы было хотя бы 6.`,
    hours: "Укажите часы работы, чтобы клиенты знали, когда вам писать.",
    description:
      "Расскажите о себе подробнее: опыт, что именно вы делаете, где работаете.",
    products:
      "Добавьте услуги с ценами. Клиентам проще написать, когда видно цену.",
    whatsapp: "Добавьте WhatsApp, чтобы клиенты могли написать в один клик.",
    share:
      "Отправьте ссылку на свою страницу постоянным клиентам и попросите поделиться ею.",
  },
  he: {
    avatar: "הוסיפו תמונה או לוגו. דף עם פנים מעורר יותר אמון.",
    works: (n: number) =>
      n === 0
        ? "הוסיפו תמונות של העבודות שלכם. לקוחות בוחרים לפי מה שהם רואים."
        : `יש לך ${n} תמונות של עבודות. הוסיפו עוד, לפחות 6.`,
    hours: "ציינו שעות פעילות, כדי שלקוחות יידעו מתי לפנות.",
    description:
      "ספרו עוד על עצמכם: ניסיון, מה בדיוק אתם עושים, איפה אתם עובדים.",
    products: "הוסיפו שירותים עם מחירים. קל יותר לפנות כשרואים מחיר.",
    whatsapp: "הוסיפו וואטסאפ, כדי שלקוחות יוכלו לכתוב בלחיצה אחת.",
    share: "שלחו את הקישור לדף שלכם ללקוחות קבועים ובקשו שישתפו אותו.",
  },
} as const;

/** One concrete tip from what the page is still missing. */
// One-line preview of a team card for the chat list, in the reader's
// language (the stored text is in the account's language at sending time).
export function teamCardPreview(card: TeamCard, locale: Locale) {
  const t = teamMessages[locale];
  return card.kind === "welcome"
    ? `${t.welcomeHi} ${t.welcomeBody(card.name)}`
    : t.weekTitle;
}

export function weeklyTip(stats: WeeklyStats, locale: Locale) {
  const t = tipTexts[locale];
  const f = stats.facts;
  if (!f.avatar) return t.avatar;
  if (f.works < 6) return t.works(f.works);
  if (!f.whatsapp) return t.whatsapp;
  if (!f.hours) return t.hours;
  if (f.description < 150) return t.description;
  if (f.products === 0) return t.products;
  return t.share;
}

/** "8–14 декабря" for the week that starts on the given Sunday. */
export function weekRange(weekStart: string, locale: Locale) {
  const start = new Date(`${weekStart}T12:00:00Z`);
  const end = new Date(start.getTime() + 6 * 86400000);
  const tag = locale === "he" ? "he-IL" : "ru-RU";
  const day = new Intl.DateTimeFormat(tag, { day: "numeric", timeZone: "UTC" });
  const full = new Intl.DateTimeFormat(tag, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  // Hebrew: keep "6–12" in reading order inside the right-to-left line.
  const isolate = (text: string) =>
    locale === "he" ? `\u2066${text}\u2069` : text;
  return start.getUTCMonth() === end.getUTCMonth()
    ? locale === "he"
      ? full
          .format(end)
          .replace(
            day.format(end),
            isolate(`${day.format(start)}–${day.format(end)}`),
          )
      : `${day.format(start)}–${full.format(end)}`
    : `${full.format(start)} – ${full.format(end)}`;
}

/** The stats lines shown in chat and email, in display order. */
export type WeeklyNumber = {
  key: string;
  value: number;
  label: string;
  delta: string | null;
};
export function weeklyNumbers(
  stats: WeeklyStats,
  locale: Locale,
): WeeklyNumber[] {
  const t = teamMessages[locale];
  // Growth only. The wide first tile says "+12 к прошлой неделе", the small
  // ones just "+3".
  const delta = (now: number, before: number, short = false) =>
    before > 0 && now > before
      ? short
        ? `${locale === "he" ? "\u200e" : ""}+${now - before}`
        : t.vsLastWeek(now - before)
      : null;
  return [
    {
      key: "catalog",
      value: stats.catalog,
      label: t.catalog,
      delta: delta(stats.catalog, stats.prev_catalog),
    },
    {
      key: "views",
      value: stats.views,
      label: t.views,
      delta: delta(stats.views, stats.prev_views, true),
    },
    { key: "whatsapp", value: stats.whatsapp, label: t.whatsapp, delta: null },
    { key: "phone", value: stats.phone, label: t.phone, delta: null },
  ].filter(
    // Clicks are listed only when there were some.
    (item) => !["whatsapp", "phone"].includes(item.key) || item.value > 0,
  );
}

/** Demand line only when it is a meaningful number. */
export function weeklyDemand(stats: WeeklyStats, locale: Locale) {
  const category = locale === "he" ? stats.category_he : stats.category_ru;
  return stats.demand >= 3 && category
    ? teamMessages[locale].demand(category, stats.demand)
    : null;
}
