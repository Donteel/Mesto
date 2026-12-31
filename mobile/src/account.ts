import type { Session } from "@supabase/supabase-js";

/** A Google account signs in without a password of its own. */
export const hasPassword = (session: Session) =>
  session.user.identities
    ? session.user.identities.some((item) => item.provider === "email")
    : session.user.app_metadata.provider !== "google";
