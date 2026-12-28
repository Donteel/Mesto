"use client";

import type { Locale } from "@/i18n/config";
import { cookieMessages } from "./messages";
import { chooseCookies, trackingRefused, useCookieState } from "./store";

/** Settings page: the answer to the notice can be changed at any time. */
export function CookieSetting({ locale }: { locale: Locale }) {
  const state = useCookieState();
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
      <input
        type="checkbox"
        checked={state?.choice === "all"}
        disabled={state === undefined || trackingRefused()}
        onChange={(event) =>
          chooseCookies(event.target.checked ? "all" : "necessary")
        }
        className="size-5 accent-primary"
      />
      <span>{cookieMessages[locale].analytics}</span>
    </label>
  );
}
