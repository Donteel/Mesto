import { useRouter } from "expo-router";
import { useState } from "react";
import { authMessages } from "@/features/auth/messages";
import { useApp, useSite } from "~/app-state";
import { FormScreen } from "~/form-screen";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { toast } from "~/toast";
import { Button, Card, PasswordField, Text } from "~/ui";

const SHORTEST = 10;
/** The server cuts longer ones by bytes, so they are refused here. */
const fits = (password: string) =>
  password.length >= SHORTEST &&
  new TextEncoder().encode(password).length <= 72;

export default function Password() {
  const router = useRouter();
  const { client } = useSite();
  const { locale, session } = useApp();
  const t = strings[locale];
  const words = authMessages[locale];
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ at: string; text: string } | null>(null);
  const at = (field: string) => (error?.at === field ? error.text : undefined);

  async function save() {
    if (!current) return setError({ at: "current", text: words.invalid });
    if (!fits(next))
      return setError({ at: "next", text: words.passwordInvalid });
    if (next !== again) return setError({ at: "again", text: words.mismatch });
    if (next === current) return setError({ at: "next", text: t.samePassword });
    setError(null);
    setBusy(true);
    const known = await client.auth.signInWithPassword({
      email: session!.user.email!,
      password: current,
    });
    const refused =
      known.error ?? (await client.auth.updateUser({ password: next })).error;
    setBusy(false);
    if (!refused) {
      toast(t.passwordSaved);
      return router.back();
    }
    if (refused.status === 429)
      return setError({ at: "form", text: words.rateLimited });
    if (known.error && refused.status && refused.status < 500)
      return setError({ at: "current", text: t.wrongPassword });
    setError({
      at: refused.code === "weak_password" ? "next" : "form",
      text:
        refused.code === "weak_password"
          ? words.passwordInvalid
          : refused.code === "same_password"
            ? t.samePassword
            : words.unavailable,
    });
  }
  if (!session) return null;
  return (
    <FormScreen>
      <Stack.Screen options={{ title: t.changePassword }} />
      <Card style={{ gap: 18 }}>
        <PasswordField
          label={t.currentPassword}
          value={current}
          onChangeText={setCurrent}
          autoComplete="current-password"
          error={at("current")}
          testID="password-current"
        />
        <PasswordField
          label={words.reset}
          hint={words.passwordHint}
          value={next}
          onChangeText={setNext}
          autoComplete="new-password"
          error={at("next")}
          testID="password-next"
        />
        <PasswordField
          label={words.confirmPassword}
          value={again}
          onChangeText={setAgain}
          autoComplete="new-password"
          error={at("again")}
          onSubmitEditing={() => void save()}
          testID="password-again"
        />
        {at("form") && <Text tone="danger">{at("form")}</Text>}
        <Button
          title={t.save}
          busy={busy}
          onPress={() => void save()}
          testID="password-save"
        />
      </Card>
    </FormScreen>
  );
}
