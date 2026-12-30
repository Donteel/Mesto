import {
  GoogleSignin,
  isSuccessResponse,
} from "@react-native-google-signin/google-signin";
import type { User } from "@supabase/supabase-js";
import { providerName } from "@/features/account/schema";
import { isLocale, type Locale } from "@/i18n/config";
import type { Client } from "./site";

/** The phone's own Google window. Returns false when the person closed it. */
export async function signInWithGoogle(
  client: Client,
  clientId: string,
  locale: Locale,
) {
  GoogleSignin.configure({ webClientId: clientId });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  // Without this Google would silently take the account used last time.
  await GoogleSignin.signOut().catch(() => undefined);
  const answer = await GoogleSignin.signIn();
  if (!isSuccessResponse(answer)) return false;
  if (!answer.data.idToken) throw new Error("Google gave no token");
  const { data, error } = await client.auth.signInWithIdToken({
    provider: "google",
    token: answer.data.idToken,
  });
  if (error) throw error;
  await completeGoogleAccount(client, data.user, locale).catch(() => undefined);
  return true;
}

/** A Google account comes without our language and with a name to use. */
async function completeGoogleAccount(
  client: Client,
  user: User,
  locale: Locale,
) {
  if (!isLocale(String(user.user_metadata?.locale ?? "")))
    await client.auth.updateUser({ data: { locale } });
  const name = providerName(user.user_metadata);
  if (name.length < 2) return;
  const { data, error } = await client
    .from("account_identities")
    .select("display_name,revision")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error || data?.display_name) return;
  await client.rpc("save_account_identity", {
    expected_revision: data?.revision ?? 0,
    new_display_name: name,
  });
}
