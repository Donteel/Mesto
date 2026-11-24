import {
  installPlatform,
  isInstallDismissed,
  installDismissalKey,
} from "./policy";

const storageKey = installDismissalKey;
const dismissalDuration = 30 * 24 * 60 * 60 * 1000;
type Platform = "ios" | "android" | null;
type InstallEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let platform: Platform = null;
let prompt: InstallEvent | null = null;
let installed = false;
let dismissedUntil = 0;
const listeners = new Set<() => void>();
let cleanup: (() => void) | undefined;

export const getInstallSnapshot = () => platform;
export const getServerInstallSnapshot = () => null;

function refresh() {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {
    // Closing still works in memory when storage is blocked.
  }
  const standalone =
    installed ||
    window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)")
      .matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone;
  platform =
    standalone ||
    dismissedUntil > Date.now() ||
    isInstallDismissed(stored, Date.now())
      ? null
      : installPlatform(
          navigator.userAgent,
          navigator.maxTouchPoints,
          window.matchMedia("(max-width: 767px)").matches,
        );
  document.documentElement.dataset.installPlatform = platform ?? "";
  listeners.forEach((notify) => notify());
}

export function subscribeToInstall(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    const display = window.matchMedia(
      "(display-mode: standalone), (display-mode: fullscreen)",
    );
    const width = window.matchMedia("(max-width: 767px)");
    const onPrompt = (event: Event) => {
      // Leave the browser's own prompt alone on desktop.
      if (
        !installPlatform(
          navigator.userAgent,
          navigator.maxTouchPoints,
          width.matches,
        )
      )
        return;
      event.preventDefault();
      prompt = event as InstallEvent;
      refresh();
    };
    const onInstalled = () => {
      installed = true;
      prompt = null;
      refresh();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    display.addEventListener("change", refresh);
    width.addEventListener("change", refresh);
    cleanup = () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
      display.removeEventListener("change", refresh);
      width.removeEventListener("change", refresh);
    };
    refresh();
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) cleanup?.();
  };
}

export function dismissInstallBanner() {
  dismissedUntil = Date.now() + dismissalDuration;
  try {
    localStorage.setItem(storageKey, String(dismissedUntil));
  } catch {
    // Use the in-memory expiry for this session.
  }
  refresh();
}

export async function requestInstall(): Promise<boolean> {
  const event = prompt;
  prompt = null; // A browser install event can only be used once.
  if (!event) return false;
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") {
      installed = true;
      refresh();
      return true;
    }
  } catch {
    // The browser may revoke the prompt; show manual instructions instead.
  }
  return false;
}
