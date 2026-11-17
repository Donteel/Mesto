import { authenticated } from "@/features/auth/authenticated";
import type { Locale } from "@/i18n/config";
import { AccountLinks } from "./account-navigation";
import { MessagesLink } from "@/features/messages/client";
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
