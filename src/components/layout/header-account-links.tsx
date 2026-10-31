import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";
import { AccountLinks } from "./account-navigation";
import { MessagesLink } from "@/features/messages/client";
import { cache } from "react";
const authenticated = cache(async () => {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
    return false;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  return Boolean(user && !user.is_anonymous);
});
export async function HeaderAccountLinks({ locale }: { locale: Locale }) {
  return (
    <AccountLinks
      locale={locale}
      authenticated={await authenticated()}
      includeMessages={false}
    />
  );
}
export async function HeaderMessagesLink({ locale }: { locale: Locale }) {
  return (await authenticated()) ? <MessagesLink locale={locale} /> : null;
}
