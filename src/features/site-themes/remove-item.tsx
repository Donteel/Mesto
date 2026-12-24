"use client";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { quietPage } from "./css";
import { removeTheme, useThemeRemoved } from "./use-removed";

const label: Record<Locale, string> = {
  ru: "Убрать праздничное оформление",
  he: "הסרת העיצוב החגיגי",
};

/** Row of the header menu, only while there is a festive look to remove. */
export function RemoveThemeItem({
  locale,
  theme,
}: {
  locale: Locale;
  theme: string;
}) {
  const removed = useThemeRemoved(theme);
  const quiet = quietPage(usePathname());
  if (removed || quiet) return null;
  return (
    <button type="button" data-menu-row="" onClick={() => removeTheme(theme)}>
      <span>{label[locale]}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5M4 11l3.4-.9L6.5 6.7M20 13l-3.4.9.9 3.4M4 13l3.4.9-.9 3.4M20 11l-3.4-.9.9-3.4" />
      </svg>
    </button>
  );
}
