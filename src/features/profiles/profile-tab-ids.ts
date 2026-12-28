import type { Locale } from "@/i18n/config";

export const profileTabIds = [
  "main",
  "feed",
  "works",
  "catalog",
  "reviews",
] as const;
export type ProfileTab = (typeof profileTabIds)[number];

export const profileTabLabels: Record<Locale, Record<ProfileTab, string>> = {
  ru: {
    main: "Главная",
    feed: "Лента",
    works: "Работы",
    catalog: "Каталог",
    reviews: "Отзывы",
  },
  he: {
    main: "ראשי",
    feed: "פיד",
    works: "עבודות",
    catalog: "קטלוג",
    reviews: "ביקורות",
  },
};

export function isProfileTab(value: unknown): value is ProfileTab {
  return profileTabIds.includes(value as ProfileTab);
}
