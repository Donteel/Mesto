"use client";

import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";
import "./mesto-tokens.css";
import Link from "next/link";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { LinkProvider } from "@astryxdesign/core/Link";
import { createSharedContext } from "@astryxdesign/core/internal/shared-context";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import heIL from "@astryxdesign/core/locales/he-IL.generated.js";
import ruRU from "@astryxdesign/core/locales/ru-RU.generated.js";
import type { Locale } from "@/i18n/config";

const catalogs = { "ru-RU": ruRU, "he-IL": heIL };

/*
 * A root Astryx Theme takes over <html>: it removes Mesto's data-theme (light
 * or dark) and themes the whole page, header included, and on unmount it
 * leaves <html> with no theme at all. Marking our Theme as nested keeps it to
 * its own wrapper. This is the context Astryx itself uses for nested themes
 * (0.7.25, pinned exactly); re-check it when upgrading.
 */
const ThemeNesting = createSharedContext("ThemeNestingContext", 1, false);

/**
 * Astryx area in Mesto colors and type. Use it only around the widgets that
 * need it, so pages without them never load Astryx.
 */
export function MestoAstryx({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const tag = locale === "he" ? "he-IL" : "ru-RU";
  return (
    <InternationalizationProvider
      locale={tag}
      messages={catalogs}
      dir={locale === "he" ? "rtl" : "ltr"}
    >
      <LinkProvider component={Link}>
        <ThemeNesting value>
          <Theme theme={neutralTheme}>{children}</Theme>
        </ThemeNesting>
      </LinkProvider>
    </InternationalizationProvider>
  );
}
