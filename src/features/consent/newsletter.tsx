"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { saveNewsletter, type NewsletterState } from "./actions";
import { consentMessages } from "./messages";

/** Settings page: the newsletter opt-in can be changed at any time. */
export function NewsletterSetting({
  locale,
  subscribed,
  className,
}: {
  locale: Locale;
  subscribed: boolean;
  className?: string;
}) {
  const t = consentMessages[locale];
  const [checked, setChecked] = useState(subscribed);
  const [state, action, pending] = useActionState(
    saveNewsletter.bind(null, locale),
    { status: "idle" } satisfies NewsletterState,
  );
  const saved = state.status === "saved" ? state.subscribed : subscribed;
  return (
    <section
      aria-labelledby="newsletter-title"
      className={
        className ??
        "mt-10 max-w-2xl rounded-3xl border border-border p-5 sm:p-8"
      }
    >
      <h2
        id="newsletter-title"
        className="text-lg font-semibold tracking-tight"
      >
        {t.newsletterTitle}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-foreground/70">
        {t.newsletterHint}
      </p>
      <form action={action} className="mt-5 flex flex-wrap items-center gap-4">
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            name="marketing"
            value="yes"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
            className="size-5 accent-primary"
          />
          <span>{t.newsletterOn}</span>
        </label>
        <Button type="submit" disabled={pending || checked === saved}>
          {pending ? t.pending : t.save}
        </Button>
      </form>
      <p aria-live="polite" role="status" className="mt-3 text-sm">
        {state.status === "saved" &&
          (state.subscribed ? t.newsletterSaved : t.newsletterOff)}
        {state.status === "error" && (
          <span className="text-danger">{t.unavailable}</span>
        )}
      </p>
    </section>
  );
}
