export function siteOrigin() {
  try {
    const url = new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    );
    if (url.protocol !== "http:" && url.protocol !== "https:")
      throw new Error();
    return url.origin;
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an HTTP(S) URL");
  }
}
