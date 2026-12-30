import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import { getLocales } from "expo-localization";
import { reloadAppAsync } from "expo";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Appearance,
  AppState as Lifecycle,
  I18nManager,
  Platform,
  useColorScheme,
} from "react-native";
import { isPalette, type PaletteId } from "@/features/appearance/palettes";
import { isLocale, type Locale } from "@/i18n/config";
import { paletteColors } from "./colors";
import { loadConfig, makeClient, type Client, type SiteConfig } from "./site";
import { ThemeContext, type Theme } from "./theme";

export type ThemeMode = "auto" | "light" | "dark";
type Settings = {
  locale: Locale;
  mode: ThemeMode;
  palette: PaletteId;
  /** City or zone of the search; "" is the whole country. */
  city: string;
};
type Site = { config: SiteConfig; client: Client };

type AppState = Settings & {
  change: (next: Partial<Settings>) => void;
  site: Site | null;
  failed: boolean;
  retry: () => void;
  session: Session | null;
  /** False until the saved sign-in has been read. */
  sessionReady: boolean;
};

const SETTINGS_KEY = "mesto:settings";
const AppContext = createContext<AppState | null>(null);

function phoneLocale(): Locale {
  const language = getLocales()[0]?.languageCode;
  return language === "he" || language === "iw" ? "he" : "ru";
}

async function readSettings(): Promise<Settings> {
  const defaults: Settings = {
    locale: phoneLocale(),
    mode: "auto",
    palette: "sky",
    city: "",
  };
  try {
    const saved = JSON.parse(
      (await AsyncStorage.getItem(SETTINGS_KEY)) ?? "{}",
    ) as Partial<Record<keyof Settings, unknown>>;
    return {
      locale:
        typeof saved.locale === "string" && isLocale(saved.locale)
          ? saved.locale
          : defaults.locale,
      mode:
        saved.mode === "light" || saved.mode === "dark" ? saved.mode : "auto",
      palette: isPalette(saved.palette) ? saved.palette : defaults.palette,
      city: typeof saved.city === "string" ? saved.city : defaults.city,
    };
  } catch {
    return defaults;
  }
}

/**
 * Hebrew mirrors every screen. Android fixes the direction when the app
 * starts, so a change of direction restarts it once.
 * @returns true when the app is about to restart
 */
function applyDirection(locale: Locale) {
  const rtl = locale === "he";
  if (Platform.OS === "web") {
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    return false;
  }
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  void reloadAppAsync("Language direction");
  return true;
}

export function AppStateProvider({
  children,
  onReady,
}: {
  children: ReactNode;
  onReady: () => void;
}) {
  const phoneScheme = useColorScheme();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [site, setSite] = useState<Site | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    void readSettings().then((next) => {
      if (!applyDirection(next.locale)) setSettings(next);
    });
  }, []);

  useEffect(() => {
    let active = true;
    let again: ReturnType<typeof setTimeout> | undefined;
    loadConfig().then(
      (config) => {
        if (active) setSite({ config, client: makeClient(config) });
      },
      (reason: unknown) => {
        console.warn("The site did not answer", reason);
        if (!active) return;
        setFailed(true);
        // The app opens by itself once the connection is back.
        again = setTimeout(() => setAttempt((value) => value + 1), 3_000);
      },
    );
    return () => {
      active = false;
      clearTimeout(again);
    };
  }, [attempt]);

  const client = site?.client;
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setSessionReady(true);
    });
    const lifecycle = Lifecycle.addEventListener("change", (state) => {
      if (state === "active") void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    });
    return () => {
      data.subscription.unsubscribe();
      lifecycle.remove();
    };
  }, [client]);

  const ready = settings !== null && (site !== null || failed);
  useEffect(() => {
    if (ready) onReady();
  }, [ready, onReady]);

  const change = useCallback((next: Partial<Settings>) => {
    setSettings((current) => {
      if (!current) return current;
      const merged = { ...current, ...next };
      void AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged)).then(
        () => {
          if (merged.locale !== current.locale) applyDirection(merged.locale);
        },
      );
      return merged;
    });
  }, []);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((value) => value + 1);
  }, []);

  // The phone's own parts of the screen (keyboard, dialogs) follow the choice.
  const mode = settings?.mode;
  useEffect(() => {
    if (!mode || Platform.OS === "web") return;
    Appearance.setColorScheme(mode === "auto" ? "unspecified" : mode);
  }, [mode]);

  const dark =
    settings?.mode === "auto"
      ? phoneScheme === "dark"
      : settings?.mode === "dark";
  const palette = settings?.palette ?? "sky";
  const theme = useMemo<Theme>(
    () => ({ dark, colors: paletteColors[palette][dark ? "dark" : "light"] }),
    [dark, palette],
  );
  const value = useMemo(
    () =>
      settings && {
        ...settings,
        change,
        site,
        failed,
        retry,
        session,
        sessionReady,
      },
    [settings, change, site, failed, retry, session, sessionReady],
  );
  if (!value) return null;
  return (
    <AppContext.Provider value={value}>
      <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const app = useContext(AppContext);
  if (!app) throw new Error("App state is missing");
  return app;
}

/** For screens, which are drawn only once the site has answered. */
export function useSite() {
  const { site } = useApp();
  if (!site) throw new Error("The site is not ready");
  return site;
}
