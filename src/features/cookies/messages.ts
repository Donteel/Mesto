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
    text: "Мы используем файлы cookie для работы сайта и анализа посещений.",
    more: "Подробнее",
    accept: "Принять",
    necessary: "Только необходимые",
    analytics: "Аналитические cookie",
  },
  he: {
    title: "קובצי Cookie",
    text: "אנחנו משתמשים בקובצי Cookie לצורך פעילות האתר וניתוח הביקורים בו.",
    more: "פרטים נוספים",
    accept: "אישור",
    necessary: "רק הכרחיים",
    analytics: "קובצי Cookie לניתוח ביקורים",
  },
};
