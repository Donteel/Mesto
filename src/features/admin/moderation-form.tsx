"use client";
import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { moderateProfile } from "./actions";
import { adminMessages } from "./messages";
import type { ModerationState } from "./schema";

type Row = {
  profile_id: string;
  slug: string;
  display_name: string;
  blocked: boolean;
  published: boolean;
};
export function ModerationList({
  locale,
  rows,
}: {
  locale: Locale;
  rows: Row[];
}) {
  const [state, action, pending] = useActionState(
    moderateProfile.bind(null, locale),
    { status: "idle" } satisfies ModerationState,
  );
  const t = adminMessages[locale];
  return (
    <div className="space-y-5">
      <div role="status" aria-live="polite" className="text-sm">
        {state.status === "error" && state.error && (
          <p className="text-danger">{t[state.error]}</p>
        )}
        {state.status === "blocked" && <p>{t.blockedDone}</p>}
        {state.status === "allowed" && <p>{t.allowed}</p>}
      </div>
      {!rows.length && (
        <p className="rounded-xl border border-dashed border-border p-8 text-center">
          {t.empty}
        </p>
      )}
      {rows.map((row) => (
        <article
          key={row.profile_id}
          className="flex min-w-0 flex-wrap items-center justify-between gap-5 surface-card rounded-[1.5rem] border border-border bg-surface p-5"
        >
          <div className="min-w-0">
            <h2 dir="auto" className="text-lg font-semibold break-words">
              {row.display_name || row.slug}
            </h2>
            <p dir="ltr" className="mt-1 break-all text-sm text-foreground/70">
              {row.slug}
            </p>
            <Link
              href={`/${locale}/admin/profiles/${row.profile_id}/edit`}
              prefetch={false}
              className="mt-3 me-5 inline-block text-sm underline"
            >
              {t.edit}
            </Link>
            {row.published && (
              <Link
                href={`/${locale}/p/${row.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                prefetch={false}
                className="mt-3 inline-block text-sm underline"
              >
                {t.open}
              </Link>
            )}
          </div>
          <form action={action}>
            <input type="hidden" name="profileId" value={row.profile_id} />
            <input
              type="hidden"
              name="intent"
              value={row.blocked ? "allow" : "block"}
            />
            <Button
              variant="outline"
              disabled={pending}
              className="h-auto min-h-10 whitespace-normal text-start"
            >
              {pending ? t.pending : row.blocked ? t.allow : t.block}
            </Button>
          </form>
        </article>
      ))}
    </div>
  );
}
