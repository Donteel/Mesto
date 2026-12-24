import "server-only";
import { readRunningTheme, type RunningTheme } from "./data";
import { themeAttributes, themeBootstrapSource, themeCss } from "./css";
import { SiteThemeLive } from "./live";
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
          __html: themeBootstrapSource(themeAttributes(theme, settings)),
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
      attributes={themeAttributes(running.theme, running.settings)}
      snow={running.settings.snow ? running.settings : null}
    />
  );
}
