"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import { shareProfile } from "@/features/profiles/sharing";
import { catalogMessages } from "./messages";

/** "Share" on a specialist card: the system share sheet, else copy the link. */
export function CardShareButton({
  locale,
  slug,
  name,
}: {
  locale: Locale;
  slug: string;
  name: string;
}) {
  const t = catalogMessages[locale];
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 2600);
    return () => window.clearTimeout(timer);
  }, [status]);
  return (
    <>
      <button
        type="button"
        className="specialist-row-button"
        aria-label={`${t.share}: ${name}`}
        onClick={async () => {
          const url = `${window.location.origin}/p/${encodeURIComponent(slug)}`;
          const result = await shareProfile(url, name, navigator);
          if (result === "copied") setStatus(t.linkCopied);
          else if (result === "manual") setStatus(t.copyLink + url);
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 15V3m0 0-4 4m4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
        {t.share}
      </button>
      <p role="status" aria-live="polite" className="profile-toast">
        {status}
      </p>
    </>
  );
}
