import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { SiteThemeForm } from "@/features/site-themes/form";
import { siteThemeMessages } from "@/features/site-themes/messages";
import { findTheme } from "@/features/site-themes/registry";
import { readSettings, themeModes } from "@/features/site-themes/settings";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function EditThemePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireStaff(locale, "themes");
  const theme = findTheme(id);
  if (!theme) notFound();
  const result = await client
    .from("site_themes")
    .select("mode, starts_on, ends_on, settings")
    .eq("theme", theme.id)
    .maybeSingle();
  if (result.error) throw new Error("Unable to load the site theme");
  const t = siteThemeMessages[locale];
  const row = result.data;
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <Link
        href={`/${locale}/admin/themes`}
        className="block w-fit text-sm underline"
      >
        {t.back}
      </Link>
      <h1 className="text-3xl font-semibold">{theme.name[locale]}</h1>
      <SiteThemeForm
        locale={locale}
        theme={theme}
        initial={{
          mode: themeModes.find((mode) => mode === row?.mode) ?? "off",
          starts_on: row?.starts_on ?? "",
          ends_on: row?.ends_on ?? "",
          settings: readSettings(row?.settings, theme.defaults),
        }}
      />
    </section>
  );
}
