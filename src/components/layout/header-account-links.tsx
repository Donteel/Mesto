import { authenticated } from "@/features/auth/authenticated";
import type { Locale } from "@/i18n/config";
import { AccountLinks } from "./account-navigation";
export async function HeaderAccountLinks({ locale }: { locale: Locale }) {
  return (
    <AccountLinks
      locale={locale}
      authenticated={await authenticated()}
      includeMessages={false}
    />
  );
}
