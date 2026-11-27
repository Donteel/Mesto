export function profileShareUrl(
  origin: string,
  publishedSlug: string | null,
  blocked: boolean,
) {
  return publishedSlug && !blocked
    ? `${new URL(origin).origin}/p/${encodeURIComponent(publishedSlug)}`
    : null;
}

type ShareBrowser = {
  share?: (data: ShareData) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

/**
 * On a computer with a mouse the system share sheet is clumsy (on Windows it
 * opens a dialog and reports nothing back), so the link is copied right away
 * and the button confirms it. Phones and tablets keep the native share sheet.
 */
export function sharingBrowser(copyOnly = false): ShareBrowser {
  const desktop =
    typeof window !== "undefined" &&
    window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
  return copyOnly || desktop ? { clipboard: navigator.clipboard } : navigator;
}

export function whatsappShareUrl(url: string, name: string) {
  return `https://wa.me/?text=${encodeURIComponent(`${name} | Mesto\n${url}`)}`;
}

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
