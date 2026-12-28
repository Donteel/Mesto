import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { QuickAction } from "@/features/admin/quick-action";
import {
  moderateReview,
  setReviewsEnabled,
} from "@/features/reviews/admin-actions";
import { HideReviewForm } from "@/features/reviews/hide-form";
import {
  adminReviewMessages,
  reviewMessages,
} from "@/features/reviews/messages";
import { readReviewConfig } from "@/features/reviews/data";
import type { ReviewReason } from "@/features/reviews/schema";
import { Stars } from "@/features/reviews/stars";
import "@/features/reviews/reviews.css";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

const FILTERS = ["all", "published", "reported", "hidden", "deleted"] as const;
type Filter = (typeof FILTERS)[number];

const reportsSchema = z.array(
  z.object({
    reason: z.string(),
    note: z.string(),
    at: z.string(),
    master: z.boolean(),
  }),
);

export default async function AdminReviewsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client, role } = await requireStaff(locale, "reviews.moderate");
  const query = await searchParams;
  const filter: Filter = FILTERS.includes(query.filter as Filter)
    ? (query.filter as Filter)
    : "all";
  const stars = /^[1-5]$/.test(String(query.stars)) ? Number(query.stars) : 0;
  const page = Math.max(1, Math.min(200, Math.trunc(Number(query.page)) || 1));
  const t = adminReviewMessages[locale];
  const r = reviewMessages[locale];
  const [result, { enabled }] = await Promise.all([
    client.rpc("admin_reviews", {
      filter,
      stars: stars || undefined,
      page_number: page,
    }),
    readReviewConfig(),
  ]);
  if (result.error) throw new Error("Unable to load reviews");
  const rows = result.data.slice(0, 50);
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jerusalem",
    }).format(new Date(value));
  const link = (
    next: Partial<{ filter: Filter; stars: number; page: number }>,
  ) => {
    const values = { filter, stars, page: 1, ...next };
    return `/${locale}/admin/reviews?filter=${values.filter}${values.stars ? `&stars=${values.stars}` : ""}${values.page > 1 ? `&page=${values.page}` : ""}`;
  };
  const chip = (active: boolean) =>
    `inline-flex min-h-10 items-center rounded-xl px-4 text-sm font-medium ${active ? "bg-primary text-primary-foreground" : "border border-border"}`;
  const act = moderateReview.bind(null, locale);
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">{t.title}</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span data-reviews-state={enabled ? "on" : "off"}>
            {enabled ? t.on : t.offState}
          </span>
          {role === "admin" && (
            <QuickAction
              key={String(enabled)}
              action={setReviewsEnabled.bind(null, locale)}
              fields={{ on: String(!enabled) }}
              label={enabled ? t.disable : t.enable}
              variant={enabled ? "outline" : "default"}
              confirm={enabled ? t.disableConfirm : t.enableConfirm}
              done={t.done}
              failed={t.failed}
            />
          )}
        </div>
      </header>
      <div className="space-y-3">
        <nav className="flex flex-wrap gap-2" aria-label={t.title}>
          {FILTERS.map((item) => (
            <Link
              key={item}
              href={link({ filter: item })}
              aria-current={item === filter ? "page" : undefined}
              className={chip(item === filter)}
            >
              {t.filters[item]}
            </Link>
          ))}
        </nav>
        <nav className="flex flex-wrap gap-2" aria-label={r.stars}>
          {[0, 5, 4, 3, 2, 1].map((n) => (
            <Link
              key={n}
              href={link({ stars: n })}
              aria-current={n === stars ? "page" : undefined}
              aria-label={n ? r.starsLabel(n) : undefined}
              className={chip(n === stars)}
            >
              {n ? `${n} ★` : t.allStars}
            </Link>
          ))}
        </nav>
      </div>
      {!rows.length && <p className="text-sm text-foreground/70">{t.none}</p>}
      <div className="space-y-3">
        {rows.map((row) => {
          const reports = reportsSchema.catch([]).parse(row.reports);
          const status = row.status as keyof typeof t.status;
          return (
            <article
              key={row.id}
              data-admin-review={row.id}
              data-status={row.status}
              className="space-y-3 rounded-xl border border-border bg-surface p-5"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <Stars value={row.rating} />
                <span className="sr-only">{r.starsLabel(row.rating)}</span>
                <Link
                  href={`/${locale}/p/${row.profile_slug}?tab=reviews`}
                  className="font-medium underline"
                >
                  <bdi>{row.display_name || row.profile_slug}</bdi>
                </Link>
                <span className="text-foreground/70">
                  {date(row.created_at)}
                  {row.edited_at && ` · ${r.edited} ${date(row.edited_at)}`}
                </span>
                <strong
                  className={row.status === "published" ? "" : "text-danger"}
                >
                  {t.status[status] ?? row.status}
                </strong>
              </div>
              <p className="text-sm break-words text-foreground/80">
                {t.author}: <bdi>{row.author_name ?? r.anonymous}</bdi>
                {row.author_email && (
                  <>
                    {" · "}
                    <bdi dir="ltr">{row.author_email}</bdi>
                  </>
                )}
                {row.service_date &&
                  ` · ${t.served}: ${row.service_date.split("-").reverse().join(".")}`}
              </p>
              {row.status === "deleted" && !row.moderated && (
                <p className="text-sm text-foreground/70">{t.by}</p>
              )}
              {row.moderation_reason && (
                <p className="text-sm text-foreground/80">
                  {t.reason}: {row.moderation_reason}
                </p>
              )}
              {row.body && (
                <p
                  dir="auto"
                  className="[overflow-wrap:anywhere] whitespace-pre-line"
                >
                  {row.body}
                </p>
              )}
              {row.reply && (
                <div className="border-s-2 border-primary ps-3 text-sm">
                  <p className="font-medium">{t.reply}</p>
                  <p
                    dir="auto"
                    className="[overflow-wrap:anywhere] whitespace-pre-line"
                  >
                    {row.reply}
                  </p>
                </div>
              )}
              {reports.length > 0 && (
                <ul className="space-y-1 rounded-lg bg-danger/10 p-3 text-sm text-danger">
                  {reports.map((report, index) => (
                    <li key={index}>
                      <strong>
                        {t.complaint}
                        {report.master && ` ${t.fromMaster}`}:{" "}
                        {r.reportReasons[report.reason as ReviewReason] ??
                          report.reason}
                      </strong>{" "}
                      {report.note && <bdi>{report.note}</bdi>} ·{" "}
                      {date(report.at)}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-start gap-3">
                {row.status === "published" && (
                  <HideReviewForm
                    action={act}
                    id={row.id}
                    label={t.hide}
                    placeholder={t.reasonPlaceholder}
                    failed={t.failed}
                  />
                )}
                {row.status !== "published" && row.moderated && (
                  <QuickAction
                    action={act}
                    fields={{ id: row.id, decision: "restore" }}
                    label={t.restore}
                    variant="default"
                    done={t.done}
                    failed={t.failed}
                  />
                )}
                {reports.length > 0 && (
                  <QuickAction
                    action={act}
                    fields={{ id: row.id, decision: "dismiss" }}
                    label={t.dismiss}
                    done={t.done}
                    failed={t.failed}
                  />
                )}
                {row.status !== "deleted" && (
                  <QuickAction
                    action={act}
                    fields={{ id: row.id, decision: "delete" }}
                    label={t.remove}
                    confirm={t.removeConfirm}
                    done={t.done}
                    failed={t.failed}
                  />
                )}
              </div>
            </article>
          );
        })}
      </div>
      <div className="flex gap-3">
        {page > 1 && (
          <Link href={link({ page: page - 1 })} className="underline">
            {t.prev}
          </Link>
        )}
        {result.data.length > 50 && (
          <Link href={link({ page: page + 1 })} className="underline">
            {t.next}
          </Link>
        )}
      </div>
    </section>
  );
}
