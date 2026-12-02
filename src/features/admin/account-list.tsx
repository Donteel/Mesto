"use client";
import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { createProfileForAccount } from "./actions";
import { accountMessages } from "./account-messages";
import type { CreateProfileState } from "./schema";

type Row = {
  user_id: string;
  email: string;
  display_name: string;
  registered_at: string;
  profile_id: string | null;
  profile_slug: string | null;
};

export function AccountList({ locale, rows }: { locale: Locale; rows: Row[] }) {
  const [state, action, pending] = useActionState(
    createProfileForAccount.bind(null, locale),
    { status: "idle" } satisfies CreateProfileState,
  );
  const t = accountMessages[locale];
  const date = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jerusalem",
  });
  return (
    <div className="space-y-5">
      <div role="status" aria-live="polite" className="text-sm">
        {state.status === "error" && state.error && (
          <p className="text-danger">{t[state.error]}</p>
        )}
      </div>
      {!rows.length && (
        <p className="rounded-xl border border-dashed border-border p-8 text-center">
          {t.empty}
        </p>
      )}
      {rows.map((row) => (
        <article
          key={row.user_id}
          className="flex min-w-0 flex-wrap items-center justify-between gap-5 surface-card rounded-[1.5rem] border border-border bg-surface p-5"
        >
          <div className="min-w-0">
            <h2
              dir="ltr"
              className="text-lg font-semibold break-all text-start"
            >
              {row.email}
            </h2>
            <p
              dir="auto"
              className="mt-1 break-words text-sm text-foreground/70"
            >
              {row.display_name || t.noName}
            </p>
            <p className="mt-1 text-sm text-foreground/70">
              {t.registered}: {date.format(new Date(row.registered_at))}
            </p>
          </div>
          {row.profile_id ? (
            <div className="flex flex-col items-start gap-1 text-sm">
              <span className="text-foreground/70">{t.hasProfile}</span>
              <Link
                href={`/${locale}/admin/profiles/${row.profile_id}/edit`}
                prefetch={false}
                className="underline"
              >
                {t.edit}
              </Link>
            </div>
          ) : (
            <form action={action}>
              <input type="hidden" name="ownerId" value={row.user_id} />
              <Button
                disabled={pending}
                className="h-auto min-h-10 whitespace-normal text-start"
              >
                {pending ? t.pending : t.create}
              </Button>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}
