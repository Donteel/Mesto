"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { profileMessages } from "@/features/profiles/messages";
import { authMessages } from "@/features/auth/messages";
import { MessagesLink } from "@/features/messages/client";
import { SettingsLink } from "@/features/settings/link";
import { accountMessages } from "@/features/account/messages";

export function AccountLinks({
  locale,
  authenticated,
  includeMessages = true,
}: {
  locale: Locale;
  authenticated: boolean;
  includeMessages?: boolean;
}) {
  const pathname = usePathname();
  if (
    pathname.startsWith(`/${locale}/dashboard`) ||
    pathname.startsWith(`/${locale}/messages`)
  )
    return (
      <Link
        href={`/${locale}?view=catalog#catalog`}
        aria-label={locale === "ru" ? "Найти специалиста" : "חיפוש אנשי מקצוע"}
        className="header-account-link"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="size-4 shrink-0"
        >
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 5 5" />
        </svg>
        <span className="header-account-wide">
          {locale === "ru" ? "Найти специалиста" : "חיפוש אנשי מקצוע"}
        </span>
        <span className="header-account-short">
          {locale === "ru" ? "Каталог" : "חיפוש"}
        </span>
      </Link>
    );
  return (
    <>
      {authenticated && includeMessages && <MessagesLink locale={locale} />}
      <Link
        href={`/${locale}/dashboard`}
        aria-label={authMessages[locale].dashboard}
        className="header-account-link"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="size-4 shrink-0"
        >
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
        </svg>
        <span className="header-account-wide">
          {authMessages[locale].dashboard}
        </span>
        <span className="header-account-short">
          {locale === "ru" ? "Кабинет" : "אזור אישי"}
        </span>
      </Link>
    </>
  );
}

export function AccountNavigation({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={locale === "ru" ? "Разделы кабинета" : "ניווט באזור האישי"}
      className="flex flex-col gap-2"
    >
      <Link
        href={`/${locale}/dashboard`}
        aria-current={
          pathname === `/${locale}/dashboard` ||
          pathname.startsWith(`/${locale}/dashboard/profile`)
            ? "page"
            : undefined
        }
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-transparent px-4 py-3 text-sm font-medium text-foreground/75 transition-colors hover:bg-primary/5 aria-[current=page]:border-primary/10 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          className="size-5 shrink-0"
        >
          <circle cx="12" cy="8" r="3.5" />
          <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
        </svg>
        {profileMessages[locale].title}
      </Link>
      <Link
        href={`/${locale}/dashboard/personal`}
        aria-current={
          pathname === `/${locale}/dashboard/personal` ? "page" : undefined
        }
        className="flex min-h-11 items-center rounded-2xl px-4 py-3 text-sm font-medium text-foreground/75 hover:bg-primary/5 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary"
      >
        {accountMessages[locale].settingsTitle}
      </Link>
      <MessagesLink locale={locale} variant="account" />
      <SettingsLink
        locale={locale}
        className="flex min-h-11 w-full items-center rounded-2xl px-4 py-3 text-sm font-medium text-foreground/75 hover:bg-primary/5"
      />
    </nav>
  );
}
