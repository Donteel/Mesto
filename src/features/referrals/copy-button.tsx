"use client";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { referralMessages } from "./messages";

/** A link shown in full (selectable) with a copy button next to it. */
export function CopyLink({
  locale,
  label,
  url,
}: {
  locale: Locale;
  label: string;
  url: string;
}) {
  const t = referralMessages[locale];
  const [copied, setCopied] = useState(false);
  return (
    <div className="min-w-0 text-sm">
      <p className="text-foreground/70">{label}</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <code
          dir="ltr"
          className="min-w-0 break-all rounded-md bg-background px-3 py-2 text-start select-all"
        >
          {url}
        </code>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              // The address stays selectable for manual copying.
            }
          }}
          className="rounded-md border border-border px-3 py-2 font-medium hover:bg-border/50 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span aria-live="polite">{copied ? t.copied : t.copy}</span>
        </button>
      </div>
    </div>
  );
}
