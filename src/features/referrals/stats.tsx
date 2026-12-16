import type { Locale } from "@/i18n/config";
import { referralMessages } from "./messages";

type Counts = {
  clicks: number;
  accounts: number;
  confirmed: number;
  with_page: number;
  published_now: number;
  ever_published: number;
};

/** The funnel of one link: visits, sign-ups, pages. */
export function LinkStats({ locale, link }: { locale: Locale; link: Counts }) {
  const t = referralMessages[locale];
  const items = [
    [t.clicks, link.clicks, t.clicksHint],
    [t.accounts, link.accounts],
    [t.confirmed, link.confirmed],
    [t.withPage, link.with_page],
    [t.everPublished, link.ever_published],
    [t.publishedNow, link.published_now],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.map(([label, value, hint]) => (
        <div
          key={label}
          className="rounded-xl border border-border bg-background p-3"
        >
          <dt className="text-xs text-foreground/70">{label}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">
            {Number(value)}
          </dd>
          {hint && <dd className="text-xs text-foreground/50">{hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
