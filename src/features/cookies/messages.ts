import type { Locale } from "@/i18n/config";

export const cookieMessages: Record<
  Locale,
  {
    title: string;
    /** "We use [cookies]. You can keep [only the necessary] ones." */
    use: string;
    cookies: string;
    keep: string;
    necessary: string;
    accept: string;
    analytics: string;
  }
> = {
  ru: {
    title: "Куки",
    use: "Мы используем",
    cookies: "куки",
    keep: "Можно оставить",
    necessary: "только необходимые",
    accept: "Хорошо",
    analytics: "Аналитические куки",
  },
  he: {
    title: "עוגיות",
    use: "אנחנו משתמשים",
    cookies: "בעוגיות",
    keep: "אפשר להשאיר",
    necessary: "רק את ההכרחיות",
    accept: "בסדר",
    analytics: "עוגיות לניתוח ביקורים",
  },
};
