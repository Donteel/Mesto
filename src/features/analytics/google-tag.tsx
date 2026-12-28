"use client";

import { useEffect } from "react";
import { useCookieState } from "@/features/cookies/store";

// Public GA4 measurement ID (G-…), linked to Google Ads for conversion import.
// Empty means the Google tag is never loaded.
export const GOOGLE_TAG_ID = "G-30Q75LCQWS";

type TagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
} & Record<`ga-disable-${string}`, boolean | undefined>;

function start(target: TagWindow) {
  target[`ga-disable-${GOOGLE_TAG_ID}`] = false;
  if (target.gtag) return;
  const layer = (target.dataLayer ??= []);
  target.gtag = function gtag() {
    // gtag.js reads the arguments object itself, not an array.
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments);
  };
  target.gtag("js", new Date());
  target.gtag("config", GOOGLE_TAG_ID);
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`;
  document.head.appendChild(script);
}

/** Google's cookie names in a document.cookie string. */
export function googleCookies(cookie: string) {
  return cookie
    .split("; ")
    .map((pair) => pair.split("=")[0])
    .filter((name) => /^(_ga|_gid|_gat|_gcl)/.test(name));
}

function stop(target: TagWindow) {
  target[`ga-disable-${GOOGLE_TAG_ID}`] = true;
  // Google sets them on the widest domain it can, so try each parent.
  const labels = location.hostname.split(".");
  for (const name of googleCookies(document.cookie)) {
    document.cookie = `${name}=; Path=/; Max-Age=0`;
    for (let index = 0; index < labels.length - 1; index++)
      document.cookie = `${name}=; Path=/; Max-Age=0; Domain=${labels.slice(index).join(".")}`;
  }
}

/** Loads gtag.js only after the visitor accepted it in the cookie notice. */
export function GoogleTag() {
  const choice = useCookieState()?.choice;
  useEffect(() => {
    if (!choice || !/^G-[A-Z0-9]+$/.test(GOOGLE_TAG_ID)) return;
    const target = window as unknown as TagWindow;
    if (choice === "all") start(target);
    else stop(target);
  }, [choice]);
  return null;
}
