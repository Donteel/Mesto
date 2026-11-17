"use client";
import { useEffect, useRef } from "react";
import type { Locale } from "@/i18n/config";
import { track } from "./client";

export function ProfileTracker({ locale }: { locale: Locale }) {
  const viewed = useRef(false);
  useEffect(() => {
    if (!viewed.current) {
      viewed.current = true;
      track({ event: "profile_viewed", locale });
    }
    function contact(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[data-analytics-event]");
      const action = anchor?.getAttribute("data-analytics-event");
      if (action === "phone_clicked" || action === "whatsapp_clicked")
        track({ event: action, locale });
    }
    document.addEventListener("click", contact);
    return () => document.removeEventListener("click", contact);
  }, [locale]);
  return null;
}
