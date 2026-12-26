import "server-only";

/**
 * Google sign-in stays hidden until the provider is configured in Supabase
 * Auth and AUTH_GOOGLE_ENABLED=true is set at runtime (no rebuild needed).
 */
export function googleSignInEnabled() {
  return process.env.AUTH_GOOGLE_ENABLED === "true";
}

/**
 * Public Web client ID of the Google project behind mesto.co.il (it is
 * printed in every page that shows the button, so it is not a secret). Its
 * Authorized JavaScript origins must include every address listed below;
 * mesto-dev.com is the previous one, kept so a rollback still works.
 */
const PRODUCTION_CLIENT_ID =
  "509539056682-ectlaa1orid5cur8q8dj2nd2bjn1apgi.apps.googleusercontent.com";
const PRODUCTION_SITES = ["https://mesto.co.il", "https://mesto-dev.com"];

/**
 * Google OAuth Web client ID (runtime, no rebuild). When set, the button
 * signs in through Google's own popup on our domain, so Google shows the
 * site instead of the Supabase project address. AUTH_GOOGLE_CLIENT_ID wins;
 * "off" turns the popup off. Without it the production site uses its own
 * client and other hosts (local runs, tests) keep the older redirect through
 * Supabase, because Google refuses the popup on origins it does not know.
 */
export function googleClientId() {
  const configured = process.env.AUTH_GOOGLE_CLIENT_ID?.trim();
  if (configured === "off") return undefined;
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const id =
    configured ||
    (site && PRODUCTION_SITES.includes(site) ? PRODUCTION_CLIENT_ID : "");
  return /^[\w-]+\.apps\.googleusercontent\.com$/.test(id) ? id : undefined;
}
