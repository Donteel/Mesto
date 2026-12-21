import { cookies } from "next/headers";
import { isLocale } from "@/i18n/config";
import { localeCookie } from "@/i18n/preference";
import {
  accountReply,
  accountSession,
  validAccountOrigin,
} from "@/features/account/server";

// The language picked in the header or settings becomes the account's
// language, so team messages, weekly reports, emails and alerts follow it.
// The choice is read from the cookie the picker has just written.
export async function POST(request: Request) {
  try {
    if (!validAccountOrigin(request))
      return accountReply({ error: "forbidden" }, 403);
    const language = (await cookies()).get(localeCookie)?.value;
    if (!language || !isLocale(language))
      return accountReply({ error: "invalid" }, 400);
    const { client, user } = await accountSession();
    if (!user) return accountReply({ ok: true });
    if (user.user_metadata?.locale !== language) {
      const { error } = await client.auth.updateUser({
        data: { locale: language },
      });
      if (error) return accountReply({ error: "unavailable" }, 503);
    }
    return accountReply({ ok: true });
  } catch {
    return accountReply({ error: "unavailable" }, 503);
  }
}
