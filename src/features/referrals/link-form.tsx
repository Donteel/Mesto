"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { saveReferralLink } from "./actions";
import { referralMessages } from "./messages";
import type { LinkFormState } from "./schema";

const field = "mt-2 w-full rounded-md border border-border bg-background p-3";

/** New link (no `link`) or the settings of an existing one. */
export function LinkForm({
  locale,
  link,
}: {
  locale: Locale;
  link?: {
    id: string;
    name: string;
    note: string;
    code: string;
    active: boolean;
  };
}) {
  const t = referralMessages[locale];
  const [state, action, pending] = useActionState(
    saveReferralLink.bind(null, locale),
    { status: "idle" } satisfies LinkFormState,
  );
  return (
    <form
      action={action}
      className="grid gap-4 rounded-xl border border-border bg-surface p-5 sm:grid-cols-2"
    >
      {link && <input type="hidden" name="linkId" value={link.id} />}
      <label className="min-w-0 text-sm">
        {t.name}
        <input
          name="name"
          required
          maxLength={100}
          dir="auto"
          defaultValue={link?.name}
          className={field}
        />
      </label>
      <label className="min-w-0 text-sm">
        {t.code}
        <input
          name="code"
          dir="ltr"
          maxLength={24}
          pattern="[A-Za-z0-9]{3,24}"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          defaultValue={link?.code}
          required={Boolean(link)}
          className={`${field} text-start`}
          aria-describedby="referral-code-hint"
        />
        <span
          id="referral-code-hint"
          className="mt-1 block text-xs text-foreground/60"
        >
          {t.codeHint}
        </span>
      </label>
      <label className="min-w-0 text-sm sm:col-span-2">
        {t.note}
        <input
          name="note"
          maxLength={500}
          dir="auto"
          defaultValue={link?.note}
          className={field}
        />
      </label>
      {link && (
        <label className="flex items-start gap-2.5 text-sm sm:col-span-2">
          <input
            type="checkbox"
            name="active"
            value="yes"
            defaultChecked={link.active}
            className="mt-0.5 size-4 accent-primary"
          />
          <span>
            {t.active}
            <span className="block text-xs text-foreground/60">
              {t.offHint}
            </span>
          </span>
        </label>
      )}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.saving : link ? t.save : t.add}
        </Button>
        <p role="status" aria-live="polite" className="text-sm">
          {state.status === "saved" && (
            <span className="text-primary">{t.saved}</span>
          )}
          {state.status === "error" && state.error && (
            <span className="text-danger">{t.errors[state.error]}</span>
          )}
        </p>
      </div>
    </form>
  );
}
