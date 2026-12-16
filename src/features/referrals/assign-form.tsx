"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { assignReferralAccount } from "./actions";
import { referralMessages } from "./messages";
import type { AssignState } from "./schema";

export function AssignForm({
  locale,
  linkId,
}: {
  locale: Locale;
  linkId: string;
}) {
  const t = referralMessages[locale];
  const [state, action, pending] = useActionState(
    assignReferralAccount.bind(null, locale),
    { status: "idle" } satisfies AssignState,
  );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="linkId" value={linkId} />
      <p className="text-sm text-foreground/70">{t.assignHint}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 text-sm">
          {t.email}
          <input
            name="email"
            type="email"
            required
            dir="ltr"
            maxLength={320}
            className="mt-2 w-full rounded-md border border-border bg-background p-3 text-start"
          />
        </label>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? t.saving : t.assignButton}
        </Button>
      </div>
      <p role="status" aria-live="polite" className="text-sm">
        {state.status === "assigned" && (
          <span className="text-primary">{t.assigned}</span>
        )}
        {state.status === "error" && state.error && (
          <span className="text-danger">{t.errors[state.error]}</span>
        )}
      </p>
    </form>
  );
}
