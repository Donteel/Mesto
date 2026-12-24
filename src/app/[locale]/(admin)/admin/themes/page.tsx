import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { SaveToast } from "@/components/ui/save-toast";
import { requireStaff } from "@/features/admin/access";
import { QuickAction } from "@/features/admin/quick-action";
import { israelToday } from "@/features/banners/presentation";
import { formatDay } from "@/features/feed/messages";
import { setSiteTheme } from "@/features/site-themes/actions";
import { siteThemeMessages } from "@/features/site-themes/messages";
import { siteThemes } from "@/features/site-themes/registry";
import { currentTheme, themeState } from "@/features/site-themes/settings";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminThemesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireStaff(locale, "themes");
  const list = await client
    .from("site_themes")
    .select("theme, mode, starts_on, ends_on");
  if (list.error) throw new Error("Unable to load site themes");
  const t = siteThemeMessages[locale];
  const today = israelToday();
  // Rows of themes this release does not have change nothing on the site.
  const rows = list.data.filter((row) =>
    siteThemes.some((theme) => theme.id === row.theme),
  );
  const current = currentTheme(rows, today);
  const base = `/${locale}/admin/themes`;
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <SaveToast
        message={(await searchParams).saved === "1" ? t.saved : null}
      />
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">{t.title}</h1>
        <p data-current-theme={current?.theme ?? ""}>
          {t.now}:{" "}
          <b className="font-semibold">
            {siteThemes.find((theme) => theme.id === current?.theme)?.name[
              locale
            ] ?? t.usual}
          </b>
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {siteThemes.map((theme) => {
          const row = rows.find((item) => item.theme === theme.id);
          const state = themeState(row, current, today);
          const { light, dark } = theme.colors;
          return (
            <article
              key={theme.id}
              data-site-theme={theme.id}
              data-state={state}
              className="overflow-hidden rounded-xl border border-border bg-surface"
            >
              <div aria-hidden="true" className="grid grid-cols-2">
                {(
                  [
                    [light, theme.logo.light],
                    [dark, theme.logo.dark],
                  ] as const
                ).map(([colors, logo]) => (
                  <div
                    key={logo}
                    className="grid h-32 place-items-center"
                    style={{
                      background: `linear-gradient(115deg, ${colors["hero-start"]}, ${colors["hero-end"]})`,
                    }}
                  >
                    {/* A small ready WebP; the image optimizer adds nothing. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logo} alt="" width={96} height={85} />
                  </div>
                ))}
              </div>
              <div className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">
                    {theme.name[locale]}
                  </h2>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${state === "active" ? "bg-primary text-primary-foreground" : "bg-muted"}`}
                  >
                    {t.states[state]}
                  </span>
                </div>
                <p className="text-sm text-foreground/75">
                  {theme.description[locale]}
                </p>
                {row?.mode === "auto" && row.starts_on && row.ends_on && (
                  <p className="text-sm text-foreground/75">
                    {t.modes.auto}: {formatDay(row.starts_on, locale)} –{" "}
                    {formatDay(row.ends_on, locale)}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  {state !== "active" && (
                    <QuickAction
                      action={setSiteTheme.bind(null, locale, theme.id, true)}
                      fields={{}}
                      label={t.turnOn}
                      variant="default"
                      done={t.saved}
                      failed={t.failed}
                    />
                  )}
                  {state !== "inactive" && (
                    <QuickAction
                      action={setSiteTheme.bind(null, locale, theme.id, false)}
                      fields={{}}
                      label={t.turnOff}
                      done={t.saved}
                      failed={t.failed}
                    />
                  )}
                  <Button asChild size="sm" variant="outline">
                    <Link href={`${base}/${theme.id}`}>{t.configure}</Link>
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
