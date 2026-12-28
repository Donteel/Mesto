import type { Locale } from "@/i18n/config";

export const cookieMessages: Record<
  Locale,
  {
    title: string;
    text: string;
    more: string;
    accept: string;
    necessary: string;
    analytics: string;
  }
> = {
  ru: {
    title: "Куки",
    text: "Куки нужны для работы сайта. Если разрешите, Google Analytics поможет нам считать посещения и переходы с рекламы.",
    more: "Подробнее",
    accept: "Принять",
    necessary: "Только необходимые",
    analytics: "Разрешить Google Analytics",
  },
  he: {
    title: "קובצי Cookie",
    text: "האתר צריך קובצי Cookie כדי לפעול. אם תאשרו, Google Analytics יעזור לנו למדוד ביקורים וכניסות מפרסומות.",
    more: "פרטים נוספים",
    accept: "אישור",
    necessary: "רק הכרחיים",
    analytics: "לאפשר את Google Analytics",
  },
};
