import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { SaveToast } from "@/components/ui/save-toast";
import { requireStaff } from "@/features/admin/access";
import { QuickAction } from "@/features/admin/quick-action";
import { deleteBanner, setBannerActive } from "@/features/banners/actions";
import { bannerMessages } from "@/features/banners/messages";
import {
  bannerState,
  israelToday,
  placeBanners,
} from "@/features/banners/presentation";
import { formatDay } from "@/features/feed/messages";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminBannersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireStaff(locale, "banners");
  const [list, stats] = await Promise.all([
    client
      .from("site_banners")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(200),
    client.rpc("admin_banner_stats"),
  ]);
  if (list.error || stats.error) throw new Error("Unable to load banners");
  const t = bannerMessages[locale];
  const saved = (await searchParams).saved === "1";
  const base = `/${locale}/admin/banners`;
  const today = israelToday();
  const counts = new Map(stats.data.map((row) => [row.banner_id, row]));
  const live = placeBanners(
    list.data.filter((banner) => bannerState(banner, today) === "live"),
  );
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <SaveToast message={saved ? t.saved : null} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">{t.title}</h1>
        <Button asChild>
          <Link href={`${base}/new`}>{t.create}</Link>
        </Button>
      </header>
      {!list.data.length && (
        <p className="rounded-xl border border-dashed border-border p-8 text-center">
          {t.empty}
        </p>
      )}
      <div className="space-y-3">
        {list.data.map((banner) => {
          const state = bannerState(banner, today);
          const count = counts.get(banner.id);
          const places = [
            banner.show_sides &&
              ([t.sidesShort, live.sides.includes(banner)] as const),
            banner.show_feed &&
              ([t.feedShort, live.feed.includes(banner)] as const),
          ].filter((place) => place !== false);
          const dates = [
            banner.starts_on &&
              `${t.from} ${formatDay(banner.starts_on, locale)}`,
            banner.ends_on &&
              `${t.to.toLowerCase()} ${formatDay(banner.ends_on, locale)}`,
          ].filter(Boolean);
          return (
            <article
              key={banner.id}
              data-admin-banner={banner.code}
              data-state={state}
              className={`space-y-3 rounded-xl border border-border bg-surface p-5 ${state === "live" ? "" : "opacity-75"}`}
            >
              <div className="min-w-0 space-y-1">
                <h2 className="font-semibold">
                  <Link
                    href={`${base}/${banner.id}`}
                    dir="auto"
                    className="wrap-anywhere hover:text-primary"
                  >
                    {locale === "ru" ? banner.title_ru : banner.title_he}
                  </Link>
                </h2>
                <p className="text-sm text-foreground/75">
                  {state === "live"
                    ? places
                        .map(
                          ([place, shown]) =>
                            `${place}: ${(shown ? t.states.live : t.waiting).toLowerCase()}`,
                        )
                        .join(" · ")
                    : t.states[state]}
                </p>
                {dates.length > 0 && (
                  <p className="text-sm text-foreground/75">
                    {dates.join(" ")}
                  </p>
                )}
                <p className="text-sm text-foreground/75">
                  {t.stats(
                    count?.shown ?? 0,
                    count?.clicked ?? 0,
                    count?.closed ?? 0,
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <QuickAction
                  action={setBannerActive.bind(null, locale, !banner.active)}
                  fields={{ id: banner.id }}
                  label={banner.active ? t.turnOff : t.turnOn}
                  done={t.saved}
                  failed={t.failed}
                />
                <QuickAction
                  action={deleteBanner.bind(null, locale)}
                  fields={{ id: banner.id }}
                  label={t.remove}
                  confirm={t.removeConfirm}
                  done={t.removed}
                  failed={t.failed}
                />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
