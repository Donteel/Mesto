import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { adminFilters, type UserStatus } from "@/features/admin/schema";
import { adminMessages } from "@/features/admin/messages";
import { readUsers } from "@/features/admin/data";
import { UserList, UserTabs, type Viewer } from "@/features/admin/user-list";
import { staffCan } from "@/features/admin/roles";
import type { SearchParams } from "@/features/catalog/schema";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

/** Accounts and their pages in one list (was "Аккаунты" + "Профили"). */
export default async function AdminUsersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  // Complete access verification before any list content can stream.
  const { client, user, role } = await requireStaff(locale, "profiles.view");
  const viewer: Viewer = {
    id: user.id,
    canEdit: staffCan(role, "profiles.edit"),
    canBan: staffCan(role, "accounts.ban"),
    canGrant: staffCan(role, "roles"),
  };
  const query = await searchParams;
  const t = adminMessages[locale];
  const parsed = adminFilters.safeParse(query);
  const filters = parsed.success
    ? parsed.data
    : { q: "", status: "all" as UserStatus, page: 1 };
  return (
    <section className="space-y-5 py-8 sm:py-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
      </header>
      <form
        method="get"
        action={`/${locale}/admin/profiles`}
        role="search"
        className="flex flex-wrap items-end gap-3"
      >
        {filters.status !== "all" && (
          <input type="hidden" name="status" value={filters.status} />
        )}
        <label className="min-w-0 flex-1 basis-64 text-sm">
          {t.search}
          <input
            name="q"
            type="search"
            dir="auto"
            maxLength={120}
            defaultValue={filters.q}
            className="mt-2 w-full rounded-md border border-border bg-background p-3"
          />
        </label>
        <Button type="submit" className="h-12">
          {t.find}
        </Button>
        {(filters.q || filters.status !== "all") && (
          <Link
            href={`/${locale}/admin/profiles`}
            className="py-3 text-sm underline"
          >
            {t.reset}
          </Link>
        )}
      </form>
      {!parsed.success ? (
        <p role="alert">{t.invalid}</p>
      ) : (
        <Suspense
          key={JSON.stringify(filters)}
          fallback={<p role="status">{t.pending}</p>}
        >
          <Results
            locale={locale}
            client={client}
            filters={parsed.data}
            viewer={viewer}
          />
        </Suspense>
      )}
    </section>
  );
}

async function Results({
  locale,
  client,
  filters,
  viewer,
}: {
  locale: Locale;
  viewer: Viewer;
  client: Awaited<ReturnType<typeof requireStaff>>["client"];
  filters: { q: string; status: UserStatus; page: number };
}) {
  const t = adminMessages[locale];
  const { rows, count, totals } = await readUsers(client, filters);
  return (
    <>
      <UserTabs locale={locale} filters={filters} totals={totals} />
      <p className="text-sm text-foreground/70" aria-live="polite">
        {t.count}: {count}
      </p>
      <UserList
        locale={locale}
        rows={rows}
        filters={filters}
        count={count}
        viewer={viewer}
      />
    </>
  );
}
