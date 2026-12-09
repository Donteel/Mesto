"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { acceptConsent, type ConsentState } from "./actions";
import { ConsentCheckboxes } from "./fields";
import { consentMessages } from "./messages";

export function ConsentForm({
  locale,
  next,
  marketing: initialMarketing,
}: {
  locale: Locale;
  next: string;
  marketing: boolean;
}) {
  const t = consentMessages[locale];
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(initialMarketing);
  const [state, action, pending] = useActionState(
    acceptConsent.bind(null, locale),
    {} satisfies ConsentState,
  );
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="next" value={next} />
      <ConsentCheckboxes
        locale={locale}
        terms={terms}
        marketing={marketing}
        onTerms={setTerms}
        onMarketing={setMarketing}
        missing={state.error === "consent" && !terms}
      />
      {state.error === "unavailable" && (
        <p role="alert" className="text-sm text-danger">
          {t.unavailable}
        </p>
      )}
      <Button className="w-full" disabled={pending} type="submit">
        {pending ? t.pending : t.submit}
      </Button>
    </form>
  );
}
