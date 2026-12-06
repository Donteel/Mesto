import "server-only";

/**
 * Google sign-in stays hidden until the provider is configured in Supabase
 * Auth and AUTH_GOOGLE_ENABLED=true is set at runtime (no rebuild needed).
 */
export function googleSignInEnabled() {
  return process.env.AUTH_GOOGLE_ENABLED === "true";
}

/**
 * Optional Google OAuth Web client ID (runtime, no rebuild). When set, the
 * button signs in through Google's own popup on our domain, so Google shows
 * the site instead of the Supabase project address. Without it the older
 * redirect through Supabase is used.
 */
export function googleClientId() {
  const id = process.env.AUTH_GOOGLE_CLIENT_ID?.trim();
  return id && /^[\w-]+\.apps\.googleusercontent\.com$/.test(id)
    ? id
    : undefined;
}
