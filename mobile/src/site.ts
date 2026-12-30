import { z } from "zod";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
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
