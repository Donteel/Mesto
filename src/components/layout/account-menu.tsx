import "server-only";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { authenticated } from "@/features/auth/authenticated";
import { createClient } from "@/lib/supabase/server";
import { readStaffRole } from "@/features/admin/access";
import { signOut } from "@/features/auth/actions";
import { authMessages } from "@/features/auth/messages";
import { centerMessages } from "@/features/admin/center-messages";
import { SettingsLink } from "@/features/settings/link";
import { settingsMessages } from "@/features/settings/messages";
import { Button } from "@/components/ui/button";
import { AccountNavigation } from "./account-navigation";
import { viewerKind } from "@/features/auth/viewer";
import styles from "./site-header.module.css";

function GuestSettings({ locale }: { locale: Locale }) {
  return (
    <SettingsLink locale={locale} className={styles.catalogLink}>
      <span>{settingsMessages[locale].title}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      >
        <path d="M4 7h16M4 17h16" />
        <circle cx="9" cy="7" r="3" fill="var(--surface)" />
        <circle cx="15" cy="17" r="3" fill="var(--surface)" />
      </svg>
    </SettingsLink>
  );
}

export async function AccountMenu({ locale }: { locale: Locale }) {
  if (!(await authenticated())) return <GuestSettings locale={locale} />;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user || user.is_anonymous) return <GuestSettings locale={locale} />;
  const [administrator, viewer] = await Promise.all([
    readStaffRole(client, user.id).then(Boolean),
    viewerKind(),
  ]);
  return (
    <div className="account-menu border-t border-border pt-4">
      <AccountNavigation locale={locale} specialist={viewer === "specialist"} />
      {administrator && (
        <Link
          href={`/${locale}/admin`}
          className="mt-2 flex min-h-12 items-center gap-3 text-sm font-medium text-foreground/75 hover:text-primary"
        >
          {centerMessages[locale].title}
        </Link>
      )}
      <div className="mt-4 grid min-w-0 gap-3 border-t border-border pt-4">
        <p
          dir="auto"
          className="min-w-0 truncate text-xs text-foreground/70"
          title={user.email}
        >
          {user.email}
        </p>
        <form action={signOut.bind(null, locale)}>
          <Button size="sm" variant="outline" className="min-h-11 w-full">
            {authMessages[locale].signOut}
          </Button>
        </form>
      </div>
    </div>
  );
}
