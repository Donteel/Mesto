import "server-only";
import { readRunningTheme, type RunningTheme } from "./data";
import { themeAttributes, themeBootstrapSource, themeCss } from "./css";
import type { Locale } from "@/i18n/config";
import { SiteThemeLive } from "./live";
import { RemoveTheme } from "./remove";
import "./winter.css";

export { readRunningTheme };

/** In <head>, right after ThemeScript: the look is there at the first paint. */
export function SiteThemeHead({ running }: { running: RunningTheme | null }) {
  if (!running) return null;
  const { theme, settings } = running;
  const css = themeCss(theme, settings);
  return (
    <>
      {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      <script
        dangerouslySetInnerHTML={{
          __html: themeBootstrapSource(theme, settings),
        }}
      />
    </>
  );
}

/** At the end of <body>: keeps the look while pages change, and the snow. */
export function SiteThemeEffects({
  running,
}: {
  running: RunningTheme | null;
}) {
  if (!running) return null;
  return (
    <SiteThemeLive
      theme={running.theme.id}
      attributes={themeAttributes(running.theme, running.settings)}
      snow={running.settings.snow ? running.settings : null}
    />
  );
}

/** The visitor's own way out, in the settings, next to the palette. */
export function SiteThemeRemoval({
  running,
  locale,
  className,
}: {
  running: RunningTheme | null;
  locale: Locale;
  className: string;
}) {
  return running ? (
    <RemoveTheme
      locale={locale}
      theme={running.theme.id}
      className={className}
    />
  ) : null;
}
