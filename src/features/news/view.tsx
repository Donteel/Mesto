import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { NEWS_PAGE_SIZE } from "./schema";
import { newsMessages } from "./messages";

export function NewsDate({ value, locale }: { value: string; locale: Locale }) {
  return (
    <time dateTime={value} className="text-sm text-foreground/65">
      {new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "he-IL", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jerusalem",
      }).format(new Date(value))}
    </time>
  );
}
export function NewsPagination({
  locale,
  page,
  count,
  basePath,
}: {
  locale: Locale;
  page: number;
  count: number;
  basePath: string;
}) {
  const t = newsMessages[locale];
  if (count <= NEWS_PAGE_SIZE && page === 1) return null;
  return (
    <nav
      aria-label={t.pagination}
      className="flex flex-wrap items-center justify-center gap-5 pt-6 text-sm"
    >
      {page > 1 && (
        <Link
          className="underline underline-offset-4"
          href={basePath + "?page=" + (page - 1)}
        >
          {t.previous}
        </Link>
      )}
      <span>
        {t.page} {page} / {Math.max(1, Math.ceil(count / NEWS_PAGE_SIZE))}
      </span>
      {page * NEWS_PAGE_SIZE < count && page < 10000 && (
        <Link
          className="underline underline-offset-4"
          href={basePath + "?page=" + (page + 1)}
        >
          {t.next}
        </Link>
      )}
    </nav>
  );
}
