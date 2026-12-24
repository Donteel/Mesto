import {
  colorTokens,
  type ColorMode,
  type SiteTheme,
  type ThemeColors,
} from "./registry";
import { removedSource } from "./removed";
import type { SiteThemeSettings } from "./settings";

export function colorVariables(colors: ThemeColors): Record<string, string> {
  return Object.fromEntries(
    colorTokens.map((token) => [`--${token}`, colors[token]]),
  );
}

export function logoVariables(
  { logo }: SiteTheme,
  mode: ColorMode,
): Record<string, string> {
  return {
    "--event-logo": `url("${logo[mode]}")`,
    "--event-logo-x": `${logo.box.x}px`,
    "--event-logo-y": `${logo.box.y}px`,
    "--event-logo-width": `${logo.box.width}px`,
    "--event-logo-height": `${logo.box.height}px`,
  };
}

const block = (selector: string, variables: Record<string, string>) =>
  `${selector}{${Object.entries(variables)
    .map(([name, value]) => `${name}:${value}`)
    .join(";")}}`;

/**
 * Style of the running theme, sent only while it runs. The rules wait for the
 * attributes on <html>, so quiet pages (below) keep the usual look. Colors
 * stand in for the default palette only: another palette is a visitor's own
 * choice, and masters' pages carry theirs.
 */
export function themeCss(theme: SiteTheme, settings: SiteThemeSettings) {
  const dark = '[data-theme="dark"]';
  const colors = `:root:root[data-event-colors="${theme.id}"][data-palette="sky"]`;
  const logo = `:root:root[data-event-logo="${theme.id}"]`;
  return [
    settings.colors && block(colors, colorVariables(theme.colors.light)),
    settings.colors && block(colors + dark, colorVariables(theme.colors.dark)),
    settings.logo && block(logo, logoVariables(theme, "light")),
    settings.logo && block(logo + dark, logoVariables(theme, "dark")),
  ]
    .filter(Boolean)
    .join("");
}

/** The admin panel and the messenger always keep the usual look. */
const quiet = "^/(ru|he)/(admin|messages)(/|$)";
export const quietPage = (pathname: string) => new RegExp(quiet).test(pathname);

export type ThemeAttributes = {
  eventColors?: string;
  eventLogo?: string;
  eventDecor?: string;
};
export function themeAttributes(
  theme: SiteTheme,
  settings: SiteThemeSettings,
): ThemeAttributes {
  return {
    ...(settings.colors && { eventColors: theme.id }),
    ...(settings.logo && { eventLogo: theme.id }),
    ...(settings.decor && { eventDecor: theme.id }),
  };
}

/** Sets the attributes before the first paint, like ThemeScript does. */
export function themeBootstrapSource(
  theme: SiteTheme,
  settings: SiteThemeSettings,
) {
  const attributes = themeAttributes(theme, settings);
  return `if(!new RegExp(${JSON.stringify(quiet)}).test(location.pathname)&&!${removedSource(theme.id)})Object.assign(document.documentElement.dataset,${JSON.stringify(attributes)})`;
}
