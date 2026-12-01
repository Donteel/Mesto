import "server-only";

/**
 * Google sign-in stays hidden until the provider is configured in Supabase
 * Auth and AUTH_GOOGLE_ENABLED=true is set at runtime (no rebuild needed).
 */
export function googleSignInEnabled() {
  return process.env.AUTH_GOOGLE_ENABLED === "true";
}
