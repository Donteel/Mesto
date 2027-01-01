import { z } from "zod";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createClient,
  type Session,
  type SupabaseClient,
} from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const SITE = (
  process.env.EXPO_PUBLIC_SITE_URL ?? "https://mesto.co.il"
).replace(/\/+$/, "");

export type Client = SupabaseClient<Database>;

/** What the site tells the app at start; the app keeps the last answer. */
const configSchema = z.object({
  supabaseUrl: z.url(),
  supabaseKey: z.string().startsWith("sb_publishable_"),
  feed: z.boolean(),
  googleClientId: z.string().nullable(),
  consentVersion: z.string(),
});
export type SiteConfig = z.infer<typeof configSchema>;

const CONFIG_KEY = "mesto:config";

async function fetchConfig(): Promise<SiteConfig> {
  const stop = new AbortController();
  // The first start of a slow phone alone can take ten seconds.
  const timer = setTimeout(() => stop.abort(), 20_000);
  try {
    const response = await fetch(`${SITE}/api/app/config`, {
      signal: stop.signal,
    });
    if (!response.ok) throw new Error(`Config ${response.status}`);
    const config = configSchema.parse(await response.json());
    await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    return config;
  } finally {
    clearTimeout(timer);
  }
}

/** The saved answer opens the app at once; a fresh one is read for next time. */
export async function loadConfig(): Promise<SiteConfig> {
  const saved = await AsyncStorage.getItem(CONFIG_KEY);
  if (saved) {
    const parsed = configSchema.safeParse(JSON.parse(saved));
    if (parsed.success) {
      fetchConfig().catch(() => undefined);
      return parsed.data;
    }
  }
  return fetchConfig();
}

export function makeClient(config: SiteConfig): Client {
  return createClient<Database>(config.supabaseUrl, config.supabaseKey, {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      // The link in a sign-up letter then ends on the site's own page.
      flowType: "pkce",
    },
  });
}

export const siteUrl = (path: string) =>
  path.startsWith("http") ? path : `${SITE}${path}`;

const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
/** UTF-8 text as base64url; the phone's engine has no Buffer. */
function base64url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const part =
      (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const letters = Math.min(4, bytes.length - i + 1);
    for (let n = 0; n < letters; n += 1)
      out += alphabet[(part >> (18 - 6 * n)) & 63];
  }
  return out;
}

const COOKIE_PART = 3180; // as @supabase/ssr cuts it
/**
 * The site knows people by its sign-in cookie. The app shows it the same
 * short-lived pass; the key that renews it never leaves the phone.
 */
export function siteCookie(config: SiteConfig, session: Session) {
  const project = new URL(config.supabaseUrl).hostname.split(".")[0];
  const name = `sb-${project}-auth-token`;
  const value = `base64-${base64url(
    JSON.stringify({
      access_token: session.access_token,
      token_type: "bearer",
      expires_in: session.expires_in,
      expires_at: session.expires_at,
      refresh_token: "app",
      user: { id: session.user.id },
    }),
  )}`;
  if (value.length <= COOKIE_PART) return `${name}=${value}`;
  const parts: string[] = [];
  for (let from = 0; from < value.length; from += COOKIE_PART)
    parts.push(
      `${name}.${parts.length}=${value.slice(from, from + COOKIE_PART)}`,
    );
  return parts.join("; ");
}
