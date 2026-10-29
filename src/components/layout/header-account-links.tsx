import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";
import { AccountLinks } from "./account-navigation";
export async function HeaderAccountLinks({ locale }: { locale: Locale }) {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
    return <AccountLinks locale={locale} authenticated={false} />;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  return (
    <AccountLinks
      locale={locale}
      authenticated={Boolean(user && !user.is_anonymous)}
    />
  );
}
