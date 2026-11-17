export function isInstallDismissed(value: string | null, now: number): boolean {
  const expiry = Number(value);
  return Number.isFinite(expiry) && expiry > now;
}

export function installPlatform(
  userAgent: string,
  maxTouchPoints: number,
  narrow: boolean,
): "ios" | "android" | null {
  if (!narrow) return null;
  if (
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)
  )
    return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return null;
}
