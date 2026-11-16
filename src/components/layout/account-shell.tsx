import "server-only";
import Link from "next/link";
import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/features/admin/access";
import { signOut } from "@/features/auth/actions";
import { authMessages } from "@/features/auth/messages";
import { newsMessages } from "@/features/news/messages";
import { adminMessages } from "@/features/admin/messages";
import { Button } from "@/components/ui/button";
import { AccountNavigation } from "./account-navigation";

// Pages verify the session before passing the user. This component only lays
// out private account screens; it is not an authorization boundary.
export async function AccountShell({
  locale,
  user,
  children,
}: {
  locale: Locale;
  user: Pick<User, "id" | "email">;
  children: ReactNode;
}) {
  const administrator = await isAdmin(await createClient(), user.id);
  return (
    <div className="account-shell grid gap-7 py-6 sm:py-9 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-9">
      <aside className="account-sidebar min-w-0 lg:sticky lg:top-6 lg:self-start">
        <h2 className="mb-3 px-4 text-xs font-semibold tracking-wide text-foreground/70">
          {authMessages[locale].dashboard}
        </h2>
        <AccountNavigation locale={locale} />
        {administrator && (
          <Link
            href={`/${locale}/admin`}
            className="mt-3 block rounded-xl px-4 py-2 text-sm text-foreground/70 hover:bg-surface"
          >
            {adminMessages[locale].title}
          </Link>
        )}
        {administrator && (
          <Link
            href={`/${locale}/admin/news`}
            className="mt-1 block rounded-xl px-4 py-2 text-sm text-foreground/70 hover:bg-surface"
          >
            {newsMessages[locale].manage}
          </Link>
        )}
        <div className="account-session mt-4 flex min-w-0 items-center justify-between gap-3 border-t border-border pt-4 lg:mt-8 lg:flex-col lg:items-stretch">
          <p
            dir="auto"
            className="min-w-0 truncate px-1 text-xs text-foreground/70"
            title={user.email}
          >
            {user.email}
          </p>
          <form action={signOut.bind(null, locale)}>
            <Button size="sm" variant="outline" className="lg:w-full">
              {authMessages[locale].signOut}
            </Button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
