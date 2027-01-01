import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { accountMessages } from "@/features/account/messages";
import { askSite, ApiError } from "~/api";
import { useApp, useSite } from "~/app-state";
import { FormScreen } from "~/form-screen";
import { Stack } from "~/stack";
import { authMessages } from "@/features/auth/messages";
import { toast } from "~/toast";
import { Button, Card, Field, Text } from "~/ui";

export default function DeleteAccount() {
  const router = useRouter();
  const queries = useQueryClient();
  const site = useSite();
  const { locale, session } = useApp();
  const t = accountMessages[locale];
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = word.trim().toUpperCase() === t.deleteWord;

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await askSite(
        site,
        "/api/account/delete",
        {},
        { json: { confirm: true } },
      );
    } catch (reason) {
      setBusy(false);
      return setError(
        reason instanceof ApiError && reason.code === "admin"
          ? t.deleteAdmin
          : t.deleteUnavailable,
      );
    }
    // The account is gone: only the phone's own copy of it is left.
    await site.client.auth.signOut({ scope: "local" }).catch(() => undefined);
    queries.clear();
    toast(authMessages[locale].accountDeleted);
    router.dismissTo("/account");
  }
  if (!session && !busy) return null;
  return (
    <FormScreen>
      <Stack.Screen options={{ title: t.deleteTitle }} />
      <Card style={{ gap: 18 }}>
        <Text>{t.deleteHint}</Text>
        <Field
          label={t.deleteConfirm}
          value={word}
          onChangeText={setWord}
          autoCapitalize="characters"
          autoCorrect={false}
          testID="delete-word"
        />
        {error !== "" && <Text tone="danger">{error}</Text>}
        <Button
          kind="danger"
          title={t.deleteSubmit}
          busy={busy}
          disabled={!ready}
          onPress={() => void remove()}
          testID="delete-submit"
        />
      </Card>
    </FormScreen>
  );
}
