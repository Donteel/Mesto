import "server-only";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import type { Database } from "@/types/database";
import {
  bannerHref,
  bannerIcons,
  bannerImage,
  type BannerView,
} from "./presentation";

type Row = Database["public"]["Functions"]["active_banners"]["Returns"][number];

// Every page asks for banners, so the answer is kept for a minute. Banners are
// an extra: a slow or failed read shows the last known ones (or none) and
// never breaks or holds up a page.
const FRESH_MS = 60_000;
const RETRY_MS = 15_000;
const TIMEOUT_MS = 3_000;
type Store = { rows: Row[]; until: number; pending: Promise<Row[]> | null };
// On globalThis because Next.js bundles pages and actions separately.
const holder = globalThis as typeof globalThis & { mestoBanners?: Store };
const store = (holder.mestoBanners ??= { rows: [], until: 0, pending: null });

async function load() {
  try {
    const result = await publicClient()
      .rpc("active_banners")
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (result.error) throw new Error("Unable to load banners");
    store.rows = result.data ?? [];
    store.until = Date.now() + FRESH_MS;
  } catch {
    console.warn("Banners unavailable");
    store.until = Date.now() + RETRY_MS;
  } finally {
    store.pending = null;
  }
  return store.rows;
}

export async function readActiveBanners() {
  if (store.until > Date.now()) return store.rows;
  return (store.pending ??= load());
}

/** After an admin's change the next page reads the banners again. */
export function forgetBanners() {
  store.until = 0;
  store.pending = null;
}

export function bannerView(row: Row, locale: Locale): BannerView {
  const pick = (ru: string, he: string) => (locale === "ru" ? ru : he);
  return {
    code: row.code,
    icon: bannerIcons.find((icon) => icon === row.icon) ?? "news",
    title: pick(row.title_ru, row.title_he),
    body: pick(row.body_ru, row.body_he),
    // A language without its own picture uses the other one.
    image: bannerImage(
      pick(row.image_ru || row.image_he, row.image_he || row.image_ru),
    ),
    link: row.url
      ? {
          href: bannerHref(locale, row.url),
          label: pick(row.button_ru, row.button_he),
          external: !row.url.startsWith("/"),
        }
      : null,
    since: row.shown_since,
  };
}
