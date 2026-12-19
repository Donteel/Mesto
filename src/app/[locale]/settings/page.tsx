import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { PaletteSelect } from "@/components/layout/palette-select";
import { SettingsSection } from "@/features/settings/section";
import { settingsMessages } from "@/features/settings/messages";
import { settingsReturnHref } from "@/features/settings/navigation";
import styles from "@/features/settings/settings.module.css";
import { authenticated } from "@/features/auth/authenticated";
import { createClient } from "@/lib/supabase/server";
import { readMarketingConsent } from "@/features/consent/server";
import { NewsletterSetting } from "@/features/consent/newsletter";
import { AccountDeletion } from "@/features/account/deletion";
import { accountMessages } from "@/features/account/messages";

/** The signed-in account behind the settings page, if any. */
async function readAccount() {
  if (!(await authenticated())) return null;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user || user.is_anonymous) return null;
  const subscribed = await readMarketingConsent(client, user.id);
  return { email: user.email ?? null, subscribed };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return {
    title: `${settingsMessages[locale].title} · Mesto`,
    robots: { index: false, follow: false },
  };
}

export default async function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { next } = await searchParams;
  const t = settingsMessages[locale];
  const account = await readAccount();
  const a = accountMessages[locale];
  return (
    <div className={styles.page}>
      <Link
        href={settingsReturnHref(
          locale,
          typeof next === "string" ? next : undefined,
        )}
        className={styles.back}
      >
        {t.back}
      </Link>
      <div className={styles.heading}>
        <h1>{t.title}</h1>
        <p>{t.description}</p>
      </div>
      <div className={styles.layout}>
        <nav aria-label={t.navigation} className={styles.navigation}>
          <a href="#language">{t.language}</a>
          <a href="#appearance">{t.appearance}</a>
          {account && <a href="#account">{t.account}</a>}
        </nav>
        <div className={styles.content}>
          <SettingsSection
            id="language"
            title={t.language}
            description={t.languageHint}
          >
            <div className={styles.row}>
              <span>{t.languageLabel}</span>
              <div className={styles.language}>
                <Suspense>
                  <LanguageSwitcher locale={locale} />
                </Suspense>
              </div>
            </div>
          </SettingsSection>
          <SettingsSection
            id="appearance"
            title={t.appearance}
            description={t.appearanceHint}
          >
            <div className={styles.row}>
              <span>{t.theme}</span>
              <ThemeToggle locale={locale} />
            </div>
            <div className={styles.palette}>
              <h3>{t.palette}</h3>
              <PaletteSelect locale={locale} inline />
            </div>
          </SettingsSection>
          <p className={styles.note}>{t.saved}</p>
          {account && (
            <>
              <SettingsSection
                id="account"
                title={a.settingsTitle}
                description={a.settingsHint}
              >
                {account.email && (
                  <p className="text-sm">
                    {a.signedInAs}{" "}
                    <bdi dir="ltr" className="font-semibold">
                      {account.email}
                    </bdi>
                  </p>
                )}
              </SettingsSection>
              <NewsletterSetting
                locale={locale}
                subscribed={account.subscribed}
                className={styles.section}
              />
              <AccountDeletion
                locale={locale}
                className={`${styles.section} ${styles.danger}`}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
