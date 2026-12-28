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
import { CookieSetting } from "@/features/cookies/setting";
import { settingsReturnHref } from "@/features/settings/navigation";
import styles from "@/features/settings/settings.module.css";
import { authenticated } from "@/features/auth/authenticated";
import { createClient } from "@/lib/supabase/server";
import { readMarketingConsent } from "@/features/consent/server";
import { NewsletterSetting } from "@/features/consent/newsletter";
import { TelegramSetting } from "@/features/telegram/setting";
import { AccountDeletion } from "@/features/account/deletion";
import { accountMessages } from "@/features/account/messages";
import { readAccountIdentity } from "@/features/account/data";
import { AccountIdentityForm } from "@/features/account/form";
import { needsProfileSetup } from "@/features/profiles/onboarding";
import {
  readRunningTheme,
  SiteThemeRemoval,
} from "@/features/site-themes/view";
import { ProfileSettingsLinks } from "@/features/settings/profile-links";

/** The signed-in account behind the settings page, if any. */
async function readAccount() {
  if (!(await authenticated())) return null;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user || user.is_anonymous) return null;
  const subscribed = await readMarketingConsent(client, user.id);
  const [telegram, questionNotices] = await Promise.all([
    client.rpc("telegram_link_status"),
    client.rpc("telegram_question_notices"),
  ]);
  const profile = await client
    .from("profiles")
    .select("onboarding_step")
    .eq("owner_id", user.id)
    .maybeSingle();
  const unfinished =
    profile.data !== null &&
    needsProfileSetup({ onboardingStep: profile.data.onboarding_step });
  // Until the specialist's page is set up, the person is known by the account's
  // name and photo. A failed read hides the section, not the other settings.
  const identity =
    profile.error || (profile.data && !unfinished)
      ? null
      : await readAccountIdentity(client, user.id).catch(() => null);
  return {
    id: user.id,
    specialist: profile.data ? { unfinished } : null,
    identity,
    email: user.email ?? null,
    subscribed,
    telegram: telegram.data === true,
    questionNotices: profile.data ? questionNotices.data === true : null,
  };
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
  const [account, siteTheme] = await Promise.all([
    readAccount(),
    readRunningTheme(),
  ]);
  const a = accountMessages[locale];
  const hasProfile = Boolean(account?.specialist || account?.identity);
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
      </div>
      <div className={styles.layout}>
        <nav aria-label={t.navigation} className={styles.navigation}>
          {hasProfile && <a href="#profile">{t.profile}</a>}
          <a href="#language">{t.language}</a>
          <a href="#appearance">{t.appearance}</a>
          <a href="#cookies">{t.cookies}</a>
          {account && <a href="#account">{t.account}</a>}
        </nav>
        <div className={styles.content}>
          {hasProfile && account && (
            <SettingsSection id="profile" title={t.profileTitle}>
              {account.identity && (
                <AccountIdentityForm
                  key={account.id}
                  locale={locale}
                  initial={account.identity}
                />
              )}
              {account.specialist && (
                <ProfileSettingsLinks
                  locale={locale}
                  unfinished={account.specialist.unfinished}
                />
              )}
            </SettingsSection>
          )}
          <SettingsSection id="language" title={t.language}>
            <div className={styles.row}>
              <span>{t.languageLabel}</span>
              <div className={styles.language}>
                <Suspense>
                  <LanguageSwitcher locale={locale} />
                </Suspense>
              </div>
            </div>
          </SettingsSection>
          <SettingsSection id="appearance" title={t.appearance}>
            <div className={styles.row}>
              <span>{t.theme}</span>
              <ThemeToggle locale={locale} />
            </div>
            <SiteThemeRemoval
              running={siteTheme}
              locale={locale}
              className={styles.row}
            />
            <div className={styles.palette}>
              <h3>{t.palette}</h3>
              <PaletteSelect locale={locale} inline />
            </div>
          </SettingsSection>
          <SettingsSection id="cookies" title={t.cookies}>
            <CookieSetting locale={locale} />
          </SettingsSection>
          {account && (
            <>
              <SettingsSection id="account" title={a.settingsTitle}>
                {account.email && (
                  <p className="text-sm">
                    {a.signedInAs}{" "}
                    <bdi dir="ltr" className="font-semibold">
                      {account.email}
                    </bdi>
                  </p>
                )}
              </SettingsSection>
              <TelegramSetting
                locale={locale}
                linked={account.telegram}
                questions={account.questionNotices}
                className={styles.section}
              />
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
