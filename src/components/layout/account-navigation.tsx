"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { profileMessages } from "@/features/profiles/messages";
import { authMessages } from "@/features/auth/messages";
import { MessagesLink } from "@/features/messages/client";

export function AccountLinks({
  locale,
  authenticated,
}: {
  locale: Locale;
  authenticated: boolean;
}) {
  const pathname = usePathname();
  if (
    pathname.startsWith(`/${locale}/dashboard`) ||
    pathname.startsWith(`/${locale}/messages`)
  )
    return (
      <Link
        href={`/${locale}?view=catalog#catalog`}
        className="rounded-full border border-border bg-surface px-3 py-2.5 font-medium hover:bg-primary/5"
      >
        {locale === "ru" ? "Найти специалиста" : "חיפוש אנשי מקצוע"}
      </Link>
    );
  return (
    <>
      {authenticated && <MessagesLink locale={locale} />}
      <Link
        href={`/${locale}/dashboard`}
        className="me-1 rounded-full border border-border bg-surface px-3 py-2.5 font-medium transition-colors hover:border-primary/30 hover:bg-primary/5"
      >
        {authMessages[locale].dashboard}
      </Link>
    </>
  );
}

export function AccountNavigation({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={locale === "ru" ? "Разделы кабинета" : "ניווט באזור האישי"}
      className="flex gap-2 lg:flex-col"
    >
      <Link
        href={`/${locale}/dashboard`}
        aria-current={
          pathname.startsWith(`/${locale}/dashboard`) ? "page" : undefined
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
      <MessagesLink locale={locale} variant="account" />
    </nav>
  );
}
