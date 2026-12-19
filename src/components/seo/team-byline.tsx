import type { Locale } from "@/i18n/config";
import { teamName } from "@/features/seo/structured-data";

const labels = {
  ru: { updated: "обновлено", published: "опубликовано" },
  he: { updated: "עודכן", published: "פורסם" },
} satisfies Record<Locale, unknown>;

export function formatDay(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "he-IL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jerusalem",
  }).format(new Date(value));
}

/**
 * Visible "who and when" line for texts the Mesto team writes, matching the
 * author and dates in the page's structured data. Dates are real: pass the
 * date the text last changed, never today's date.
 */
export function TeamByline({
  locale,
  updated,
  published,
  className = "text-sm text-foreground/65",
}: {
  locale: Locale;
  updated?: string | null;
  published?: string | null;
  className?: string;
}) {
  const t = labels[locale];
  return (
    <p className={className}>
      <a href={`/${locale}/about`} rel="author" className="hover:underline">
        {teamName[locale]}
      </a>
      {published && (
        <>
          {" · "}
          {t.published}{" "}
          <time dateTime={published}>{formatDay(published, locale)}</time>
        </>
      )}
      {updated &&
        (!published || updated.slice(0, 10) !== published.slice(0, 10)) && (
          <>
            {" · "}
            {t.updated}{" "}
            <time dateTime={updated}>{formatDay(updated, locale)}</time>
          </>
        )}
    </p>
  );
}
