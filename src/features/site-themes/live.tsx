"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { quietPage, type ThemeAttributes } from "./css";
import { useThemeRemoved } from "./use-removed";
import type { SiteThemeSettings } from "./settings";

const Snow = dynamic(() => import("./snow").then((part) => part.Snow), {
  ssr: false,
});

const names = ["eventColors", "eventLogo", "eventDecor"] as const;

export function SiteThemeLive({
  theme,
  attributes,
  snow,
}: {
  theme: string;
  attributes: ThemeAttributes;
  snow: SiteThemeSettings | null;
}) {
  const pathname = usePathname();
  const removed = useThemeRemoved(theme);
  const quiet = quietPage(pathname) || removed;
  const { eventColors, eventLogo, eventDecor } = attributes;
  // The head script covers the first page; this one covers page changes.
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    if (!quiet)
      Object.assign(
        dataset,
        eventColors && { eventColors },
        eventLogo && { eventLogo },
        eventDecor && { eventDecor },
      );
    return () => {
      for (const name of names) delete dataset[name];
    };
  }, [pathname, quiet, eventColors, eventLogo, eventDecor]);

  // The page itself comes first; the snow starts when the browser is free.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(() => setReady(true), { timeout: 3000 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(() => setReady(true), 800);
    return () => clearTimeout(id);
  }, []);
  return ready && snow && !quiet ? <Snow settings={snow} /> : null;
}
