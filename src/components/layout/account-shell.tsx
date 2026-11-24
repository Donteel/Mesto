import "server-only";
import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";

// Pages verify the session before passing the user. Navigation lives in the
// header menu so private screens can use the full content width.
export function AccountShell({
  children,
}: {
  locale: Locale;
  user: Pick<User, "id" | "email">;
  children: ReactNode;
}) {
  return (
    <div className="account-shell min-w-0 py-6 sm:py-9">
      <div className="min-w-0">{children}</div>
    </div>
  );
}
