import type { Locale } from "@/i18n/config";

export function profileShareUrl(
  origin: string,
  locale: Locale,
  publishedSlug: string | null,
  blocked: boolean,
) {
  return publishedSlug && !blocked
    ? `${new URL(origin).origin}/${locale}/p/${encodeURIComponent(publishedSlug)}`
    : null;
}

type ShareBrowser = {
  share?: (data: ShareData) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

export async function shareProfile(
  url: string,
  name: string,
  browser: ShareBrowser,
): Promise<"shared" | "copied" | "cancelled" | "manual"> {
  if (browser.share) {
    try {
      await browser.share({ title: `${name} | Mesto`, url });
      return "shared";
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "name" in error &&
        error.name === "AbortError"
      )
        return "cancelled";
    }
  }
  try {
    if (!browser.clipboard) return "manual";
    await browser.clipboard.writeText(url);
    return "copied";
  } catch {
    return "manual";
  }
}
