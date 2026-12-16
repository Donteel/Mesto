import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { requireAdmin } from "@/features/admin/access";
import { readLinkDetail } from "@/features/referrals/data";
import { referralMessages } from "@/features/referrals/messages";
import { LinkForm } from "@/features/referrals/link-form";
import { LinkStats } from "@/features/referrals/stats";
import { CopyLink } from "@/features/referrals/copy-button";
import { AssignForm } from "@/features/referrals/assign-form";
import { UnlinkButton } from "@/features/referrals/unlink-button";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLinkPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !z.uuid().safeParse(id).success) notFound();
  const { client } = await requireAdmin(locale);
  const detail = await readLinkDetail(client, id);
  if (!detail) notFound();
  const { link, accounts, activity } = detail;
  const t = referralMessages[locale];
  const url = `${siteOrigin()}/r/${link.code}`;
  const date = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jerusalem",
  });
  const day = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
    dateStyle: "medium",
    timeZone: "Asia/Jerusalem",
  });
  const card = "rounded-[1.5rem] border border-border bg-surface p-5";
  return (
    <section className="space-y-8 py-8 sm:py-12">
      <Link
        href={`/${locale}/admin/links`}
        className="text-sm underline underline-offset-4"
      >
        {t.back}
      </Link>
      <header className="space-y-2">
        <h1 dir="auto" className="text-3xl font-semibold break-words">
          {link.name}
          {!link.active && (
            <span className="ms-3 rounded-full bg-border px-2 py-0.5 align-middle text-sm font-normal">
              {t.off}
            </span>
          )}
        </h1>
        {link.note && (
          <p dir="auto" className="break-words text-foreground/70">
            {link.note}
          </p>
        )}
      </header>
      <div className={`${card} space-y-4`}>
        <CopyLink locale={locale} label={t.linkMain} url={url} />
        <div className="grid gap-4 sm:grid-cols-2">
          <CopyLink locale={locale} label={t.linkRu} url={`${url}?l=ru`} />
          <CopyLink locale={locale} label={t.linkHe} url={`${url}?l=he`} />
        </div>
      </div>
      <LinkStats locale={locale} link={link} />

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">
          {t.people} ({accounts.length})
        </h2>
        {!accounts.length && (
          <p className="rounded-xl border border-dashed border-border p-6 text-center">
            {t.peopleEmpty}
          </p>
        )}
        {accounts.map((row) => {
          const status = !row.profile_id
            ? t.noPage
            : row.blocked
              ? t.statusBlocked
              : row.published
                ? t.statusPublished
                : row.first_published_at
                  ? t.statusHidden
                  : t.statusDraft;
          return (
            <article
              key={row.user_id}
              className={`${card} flex flex-wrap items-start justify-between gap-4`}
            >
              <div className="min-w-0 space-y-1 text-sm">
                <h3
                  dir="ltr"
                  className="text-base font-semibold break-all text-start"
                >
                  {row.email}
                </h3>
                {(row.profile_name || row.display_name) && (
                  <p dir="auto" className="break-words text-foreground/80">
                    {row.profile_name || row.display_name}
                  </p>
                )}
                {row.phone && (
                  <p dir="ltr" className="text-foreground/70 text-start">
                    {row.phone}
                  </p>
                )}
                <p className="text-foreground/70">
                  {t.registered}: {date.format(new Date(row.registered_at))}
                  {row.source === "admin" && ` · ${t.viaAdmin}`}
                </p>
                <p className="text-foreground/70">
                  {row.email_confirmed_at
                    ? `${t.emailConfirmed}: ${day.format(new Date(row.email_confirmed_at))}`
                    : t.notConfirmed}
                </p>
                {row.page_created_at && (
                  <p className="text-foreground/70">
                    {t.pageCreated}: {day.format(new Date(row.page_created_at))}
                  </p>
                )}
                {row.first_published_at && (
                  <p className="text-foreground/70">
                    {t.firstPublished}:{" "}
                    {day.format(new Date(row.first_published_at))}
                  </p>
                )}
                <p className="font-medium">{status}</p>
              </div>
              <div className="flex flex-col items-start gap-2 text-sm">
                {row.profile_id && (
                  <Link
                    href={`/${locale}/admin/profiles/${row.profile_id}/edit`}
                    prefetch={false}
                    className="underline"
                  >
                    {t.edit}
                  </Link>
                )}
                {row.published && row.profile_slug && (
                  <Link
                    href={`/${locale}/p/${row.profile_slug}`}
                    prefetch={false}
                    className="underline"
                  >
                    {t.view}
                  </Link>
                )}
                <UnlinkButton
                  locale={locale}
                  linkId={link.link_id}
                  userId={row.user_id}
                />
              </div>
            </article>
          );
        })}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t.activity}</h2>
        {!activity.length ? (
          <p className="text-sm text-foreground/70">{t.activityEmpty}</p>
        ) : (
          <ol className={`${card} divide-y divide-border p-0`}>
            {activity.map((event, index) => (
              <li
                key={`${event.user_id}-${event.kind}-${index}`}
                className="flex flex-wrap gap-x-3 gap-y-1 px-5 py-3 text-sm"
              >
                <time
                  dateTime={event.happened_at}
                  className="tabular-nums text-foreground/60"
                >
                  {date.format(new Date(event.happened_at))}
                </time>
                <span dir="ltr" className="break-all font-medium">
                  {event.email}
                </span>
                <span>{t.kinds[event.kind] ?? event.kind}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className={`${card} space-y-3`}>
        <h2 className="text-xl font-semibold">{t.assign}</h2>
        <AssignForm locale={locale} linkId={link.link_id} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.settings}</h2>
        <LinkForm
          locale={locale}
          link={{
            id: link.link_id,
            name: link.name,
            note: link.note,
            code: link.code,
            active: link.active,
          }}
        />
      </section>
    </section>
  );
}
