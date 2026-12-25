"use client";
import type { Locale } from "@/i18n/config";
import { removeTheme, useThemeRemoved } from "./use-removed";

const label: Record<Locale, string> = {
  ru: "Убрать праздничное оформление",
  he: "הסרת העיצוב החגיגי",
};

/** Settings row, only while there is a festive look to remove. */
export function RemoveTheme({
  locale,
  theme,
  className,
}: {
  locale: Locale;
  theme: string;
  className: string;
}) {
  if (useThemeRemoved(theme)) return null;
  return (
    <div className={className}>
      <span aria-hidden="true">{label[locale]}</span>
      <button
        type="button"
        aria-label={label[locale]}
        title={label[locale]}
        onClick={() => removeTheme(theme)}
        className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-surface text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          className="size-5"
        >
          <path d="m6 6 12 12M6 18 18 6" />
        </svg>
      </button>
    </div>
  );
}
