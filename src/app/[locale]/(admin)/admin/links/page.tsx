import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { readLinks } from "@/features/referrals/data";
import { referralMessages } from "@/features/referrals/messages";
import {
  israelDaysAgo,
  periodBounds,
  periodSchema,
} from "@/features/referrals/schema";
import { LinkForm } from "@/features/referrals/link-form";
import { LinkStats } from "@/features/referrals/stats";
import { Button } from "@/components/ui/button";
import { CopyLink } from "@/features/referrals/copy-button";
import { siteOrigin } from "@/lib/site";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLinksPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireAdmin(locale);
  const t = referralMessages[locale];
  const query = await searchParams;
  const parsed = periodSchema.safeParse({
    from: typeof query.from === "string" ? query.from : undefined,
    to: typeof query.to === "string" ? query.to : undefined,
  });
  const period = parsed.success ? parsed.data : {};
  const links = await readLinks(client, periodBounds(period));
  const base = `/${locale}/admin/links`;
  const origin = siteOrigin();
  const quick = [
    [t.allTime, base],
    [t.days7, `${base}?from=${israelDaysAgo(6)}`],
    [t.days30, `${base}?from=${israelDaysAgo(29)}`],
  ] as const;
  return (
    <section className="space-y-8 py-8 sm:py-12">
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold">{t.title}</h1>
      </header>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.create}</h2>
        <LinkForm locale={locale} />
      </section>
      <form
        method="get"
        action={base}
        className="flex flex-wrap items-end gap-4 rounded-xl border border-border bg-surface p-5"
      >
        <p className="w-full text-sm font-medium">{t.period}</p>
        <label className="text-sm">
          {t.from}
          <input
            type="date"
            name="from"
            defaultValue={period.from}
            className="mt-2 block rounded-md border border-border bg-background p-2.5"
          />
        </label>
        <label className="text-sm">
          {t.to}
          <input
            type="date"
            name="to"
            defaultValue={period.to}
            className="mt-2 block rounded-md border border-border bg-background p-2.5"
          />
        </label>
        <Button type="submit" variant="outline">
          {t.show}
        </Button>
        <nav className="flex flex-wrap gap-4 text-sm">
          {quick.map(([label, href]) => (
            <Link key={label} href={href} className="underline">
              {label}
            </Link>
          ))}
        </nav>
      </form>
      {!links.length && (
        <p className="rounded-xl border border-dashed border-border p-8 text-center">
          {t.empty}
        </p>
      )}
      <div className="space-y-4">
        {links.map((link) => (
          <article
            key={link.link_id}
            className="space-y-4 rounded-[1.5rem] border border-border bg-surface p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 dir="auto" className="text-lg font-semibold break-words">
                  {link.name}
                  {!link.active && (
                    <span className="ms-2 rounded-full bg-border px-2 py-0.5 align-middle text-xs font-normal">
                      {t.off}
                    </span>
                  )}
                </h2>
                <p dir="ltr" className="text-sm text-foreground/60 text-start">
                  /r/{link.code}
                </p>
                {link.note && (
                  <p
                    dir="auto"
                    className="mt-1 text-sm break-words text-foreground/70"
                  >
                    {link.note}
                  </p>
                )}
              </div>
              <Link
                href={`${base}/${link.link_id}`}
                className="text-sm font-medium underline"
              >
                {t.open}
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <CopyLink
                locale={locale}
                label={t.linkRu}
                url={`${origin}/r/${link.code}?l=ru`}
              />
              <CopyLink
                locale={locale}
                label={t.linkHe}
                url={`${origin}/r/${link.code}?l=he`}
              />
            </div>
            <LinkStats locale={locale} link={link} />
          </article>
        ))}
      </div>
    </section>
  );
}
