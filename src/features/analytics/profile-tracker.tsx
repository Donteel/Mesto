"use client";
import { useEffect, useRef } from "react";
import type { Locale } from "@/i18n/config";
import { track } from "./client";

// `profile` is the public slug, sent only to count per-profile daily totals.
// The owner and admins are not counted on their own pages.
export function ProfileTracker({
  locale,
  profile,
  enabled = true,
}: {
  locale: Locale;
  profile: string;
  enabled?: boolean;
}) {
  const viewed = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    if (!viewed.current) {
      viewed.current = true;
      track({ event: "profile_viewed", locale, profile });
    }
    function contact(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[data-analytics-event]");
      const action = anchor?.getAttribute("data-analytics-event");
      if (action === "phone_clicked" || action === "whatsapp_clicked")
        track({ event: action, locale, profile });
    }
    document.addEventListener("click", contact);
    return () => document.removeEventListener("click", contact);
  }, [locale, profile, enabled]);
  return null;
}
