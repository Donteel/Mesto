import "server-only";
import { publicClient } from "@/lib/supabase/public";
import { findTheme, type SiteTheme } from "./registry";
import { readSettings, type SiteThemeSettings } from "./settings";

export type RunningTheme = { theme: SiteTheme; settings: SiteThemeSettings };

// Every page asks for the theme, so the answer is kept for a minute and then
// renewed behind the visitor's back. A slow or failed read keeps the last
// known look (or the usual one) and never breaks a page.
const FRESH_MS = 60_000;
const STALE_MS = 5 * 60_000;
const RETRY_MS = 15_000;
const TIMEOUT_MS = 1_500;
type Store = {
  value: RunningTheme | null;
  loadedAt: number;
  until: number;
  pending: Promise<void> | null;
};
const empty = (): Store => ({
  value: null,
  loadedAt: 0,
  until: 0,
  pending: null,
});
// On globalThis because Next.js bundles pages and actions separately.
const holder = globalThis as typeof globalThis & { mestoSiteTheme?: Store };

async function load(store: Store) {
  try {
    const result = await publicClient()
      .rpc("active_site_theme")
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (result.error) throw new Error("Unable to load the site theme");
    const row = result.data?.[0];
    // A theme this release does not know leaves the site as it is.
    const theme = row && findTheme(row.theme);
    store.value = theme
      ? { theme, settings: readSettings(row.settings, theme.defaults) }
      : null;
    store.loadedAt = Date.now();
    store.until = store.loadedAt + FRESH_MS;
  } catch {
    console.warn("Site theme unavailable");
    store.until = Date.now() + RETRY_MS;
  } finally {
    store.pending = null;
  }
}

export async function readRunningTheme() {
  const store = (holder.mestoSiteTheme ??= empty());
  const now = Date.now();
  if (store.until > now) return store.value;
  store.pending ??= load(store);
  // After a quiet night the kept answer may be a day old: wait for the new one.
  if (now - store.loadedAt > STALE_MS) await store.pending;
  return store.value;
}

/** After an admin's change the next page reads the theme again. */
export function forgetRunningTheme() {
  // A new store: a read that is still under way must not bring back the old.
  holder.mestoSiteTheme = empty();
}
