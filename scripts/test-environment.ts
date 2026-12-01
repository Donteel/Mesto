/** Configuration shared by Playwright and its fresh application build. */
export function isolatedTestEnvironment(
  input: Record<string, string | undefined>,
) {
  const database = input.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
  const site = input.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000";
  if (!localEndpoint(database, "54321"))
    throw new Error("E2E requires disposable local Supabase at port 54321");
  if (!localEndpoint(site, "3000"))
    throw new Error("E2E requires a local application at port 3000");
  const explicitDatabase = input.NEXT_PUBLIC_SUPABASE_URL !== undefined;
  return {
    NEXT_PUBLIC_SUPABASE_URL: database,
    NEXT_PUBLIC_SITE_URL: site,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      (explicitDatabase && input.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ||
      "sb_publishable_isolated_e2e_placeholder",
    SUPABASE_SECRET_KEY: (explicitDatabase && input.SUPABASE_SECRET_KEY) || "",
    RESEND_API_KEY: "",
    CHAT_EMAIL_FROM: "",
    CHAT_EMAIL_CRON_SECRET: "",
    // Shows the Google button; tests stop at the local Auth authorize URL.
    AUTH_GOOGLE_ENABLED: "true",
    MESTO_E2E_TEST: "1",
    MESTO_UI_TEST: "0",
    MESTO_STANDALONE: "0",
  };
}

function localEndpoint(value: string, port: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(url.hostname) &&
      url.port === port &&
      url.pathname === "/" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}
