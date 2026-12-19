import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { Button } from "@/components/ui/button";
import {
  deletePost,
  dismissReports,
  hidePost,
  restorePost,
} from "@/features/feed/admin-actions";
import { feedEnabled } from "@/features/feed/data";
import { adminFeedMessages } from "@/features/feed/messages";
import { parseMedia, postMediaPath, postPath } from "@/features/feed/schema";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

const FILTERS = ["all", "reported", "hidden", "deleted"] as const;
type Filter = (typeof FILTERS)[number];

export default async function AdminFeedPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireAdmin(locale);
  const query = await searchParams;
  const filter: Filter = FILTERS.includes(query.filter as Filter)
    ? (query.filter as Filter)
    : "all";
  const page = Math.max(1, Math.min(200, Number(query.page) || 1));
  const t = adminFeedMessages[locale];
  const result = await client.rpc("admin_feed_posts", {
    filter,
    page_number: page,
  });
  if (result.error) throw new Error("Unable to load feed posts");
  const rows = result.data.slice(0, 50);
  const date = (value: string) =>
    new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jerusalem",
    }).format(new Date(value));
  const link = (next: Partial<{ filter: Filter; page: number }>) => {
    const values = { filter, page: 1, ...next };
    return `/${locale}/admin/feed?filter=${values.filter}${values.page > 1 ? `&page=${values.page}` : ""}`;
  };
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <h1 className="text-3xl font-semibold">{t.title}</h1>
      <p className="max-w-3xl text-sm leading-relaxed text-foreground/70">
        {feedEnabled() ? t.hintOn : t.hintOff}{" "}
        <Link href={`/${locale}/feed`} className="underline">
          {t.openFeed}
        </Link>
      </p>
      <nav className="flex flex-wrap gap-2" aria-label={t.title}>
        {FILTERS.map((item) => (
          <Link
            key={item}
            href={link({ filter: item })}
            aria-current={item === filter ? "page" : undefined}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${item === filter ? "bg-primary text-primary-foreground" : "border border-border"}`}
          >
            {t.filters[item]}
          </Link>
        ))}
      </nav>
      {!rows.length && <p className="text-sm text-foreground/60">{t.none}</p>}
      <div className="space-y-3">
        {rows.map((row) => {
          const media = parseMedia(row.media);
          return (
            <article
              key={row.id}
              data-admin-post={row.short_id}
              className={`space-y-3 rounded-xl border border-border bg-surface p-5 ${row.status !== "published" ? "opacity-75" : ""}`}
            >
              <p className="text-sm text-foreground/65">
                <Link
                  href={`/${locale}/p/${row.profile_slug}`}
                  className="font-medium underline"
                >
                  {row.display_name}
                </Link>{" "}
                · {date(row.published_at)} ·{" "}
                {t.kinds[row.kind as keyof typeof t.kinds] ?? row.kind} ·{" "}
                {row.lang.toUpperCase()} ·{" "}
                {t.status[row.status as keyof typeof t.status] ?? row.status} ·
                ♥ {row.like_count}
                {row.open_reports > 0 && (
                  <strong className="text-red-700">
                    {" "}
                    · {t.reports(row.open_reports)}
                    {row.last_reason
                      ? ` (${t.reasons[row.last_reason as keyof typeof t.reasons] ?? row.last_reason})`
                      : ""}
                  </strong>
                )}
              </p>
              {row.hidden_reason && (
                <p className="text-sm text-foreground/70">
                  {t.hiddenBecause}: {row.hidden_reason}
                </p>
              )}
              <p dir="auto" className="whitespace-pre-line">
                {row.body}
              </p>
              {media.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {media.map((item) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={item.id}
                      src={postMediaPath(item.id, 480)}
                      alt=""
                      className="size-20 rounded-lg object-cover"
                    />
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-end gap-3">
                {row.status === "published" && (
                  <Link
                    href={postPath(locale, row.profile_slug, row.short_id)}
                    target="_blank"
                    className="text-sm underline"
                  >
                    {t.open}
                  </Link>
                )}
                {row.status === "published" && (
                  <form
                    action={hidePost.bind(null, locale)}
                    className="flex flex-wrap items-end gap-2"
                  >
                    <input type="hidden" name="id" value={row.id} />
                    <input
                      name="reason"
                      required
                      minLength={3}
                      maxLength={300}
                      placeholder={t.reasonPlaceholder}
                      aria-label={t.reasonPlaceholder}
                      className="min-h-9 w-64 rounded-md border border-border bg-background px-3 text-sm"
                    />
                    <Button type="submit" size="sm" variant="outline">
                      {t.hide}
                    </Button>
                  </form>
                )}
                {row.status === "hidden" && (
                  <form action={restorePost.bind(null, locale)}>
                    <input type="hidden" name="id" value={row.id} />
                    <Button type="submit" size="sm">
                      {t.restore}
                    </Button>
                  </form>
                )}
                {row.open_reports > 0 && (
                  <form action={dismissReports.bind(null, locale)}>
                    <input type="hidden" name="id" value={row.id} />
                    <Button type="submit" size="sm" variant="outline">
                      {t.dismiss}
                    </Button>
                  </form>
                )}
                {row.status !== "deleted" && (
                  <form action={deletePost.bind(null, locale)}>
                    <input type="hidden" name="id" value={row.id} />
                    <Button type="submit" size="sm" variant="outline">
                      {t.remove}
                    </Button>
                  </form>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <div className="flex gap-3">
        {page > 1 && (
          <Link href={link({ page: page - 1 })} className="underline">
            ← {t.prev}
          </Link>
        )}
        {result.data.length > 50 && (
          <Link href={link({ page: page + 1 })} className="underline">
            {t.next} →
          </Link>
        )}
      </div>
    </section>
  );
}
