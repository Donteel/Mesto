import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { BackHandler } from "react-native";
import { consentMessages } from "@/features/consent/messages";
import { useApp, useSite } from "~/app-state";
import { ConsentBoxes } from "~/checkbox";
import { FormScreen } from "~/form-screen";
import { Button, Card, Text } from "~/ui";

export default function Consent() {
  const router = useRouter();
  const { locale, session } = useApp();
  const { client, config } = useSite();
  const t = consentMessages[locale];
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // The account waits for the answer: agree or sign out.
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener(
        "hardwareBackPress",
        () => true,
      );
      return () => back.remove();
    }, []),
  );

  const leave = () =>
    router.canGoBack() ? router.back() : router.replace("/");
  async function accept() {
    if (!terms) return setError(t.required);
    setBusy(true);
    setError("");
    const result = await client.rpc("accept_terms", {
      version: config.consentVersion,
      marketing,
      origin: "consent_page",
      lang: locale,
    });
    setBusy(false);
    if (result.error) setError(t.unavailable);
    else leave();
  }
  async function signOut() {
    await client.auth.signOut({ scope: "local" });
    leave();
  }
  return (
    <FormScreen>
      <Card style={{ gap: 18, padding: 22 }}>
        <Text size={16}>{t.intro}</Text>
        <ConsentBoxes
          terms={terms}
          marketing={marketing}
          onTerms={setTerms}
          onMarketing={setMarketing}
        />
        {error !== "" && <Text tone="danger">{error}</Text>}
        <Button title={t.submit} busy={busy} onPress={() => void accept()} />
        {session && (
          <Button
            kind="outline"
            title={t.signOut}
            onPress={() => void signOut()}
          />
        )}
      </Card>
    </FormScreen>
  );
}
