import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Platform, View } from "react-native";
import { authMessages } from "@/features/auth/messages";
import { authSchema } from "@/features/auth/schema";
import { useApp, useSite } from "~/app-state";
import { ConsentBoxes } from "~/checkbox";
import { FormScreen } from "~/form-screen";
import { openSite } from "~/links";
import { signInWithGoogle } from "~/sign-in";
import { SITE } from "~/site";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { Button, Field, Tap, Text } from "~/ui";

export default function Login() {
  const router = useRouter();
  const { to, product } = useLocalSearchParams<{
    to?: string;
    product?: string;
  }>();
  const { locale } = useApp();
  const { client, config } = useSite();
  const t = authMessages[locale];
  const own = strings[locale];
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const register = mode === "register";

  function finish() {
    if (to)
      router.replace({
        pathname: "/messages/new",
        params: { to, ...(product ? { product } : {}) },
      });
    else if (router.canGoBack()) router.back();
    else router.replace("/account");
  }

  async function submit() {
    const parsed = authSchema(mode).safeParse({ email, password });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0].path[0] === "email"
          ? t.emailInvalid
          : register
            ? t.passwordInvalid
            : t.invalid,
      );
      return;
    }
    if (register && !terms) return setError(t.consent);
    setError("");
    setBusy("email");
    const credentials = { email: parsed.data.email!, password };
    try {
      const result = register
        ? await client.auth.signUp({
            ...credentials,
            options: {
              // The link in the letter opens the site, which confirms it.
              emailRedirectTo: `${SITE}/auth/callback?${new URLSearchParams({
                locale,
                next: `/${locale}`,
              })}`,
              data: {
                locale,
                consent_version: config.consentVersion,
                marketing_opt_in: marketing,
              },
            },
          })
        : await client.auth.signInWithPassword(credentials);
      if (result.error) {
        const { status } = result.error;
        setError(
          status === 429
            ? t.rateLimited
            : register || !status || status >= 500
              ? t.unavailable
              : t.credentials,
        );
      } else if (register) setSent(true);
      else finish();
    } catch {
      setError(t.unavailable);
    } finally {
      setBusy(null);
    }
  }

  async function google() {
    setError("");
    setBusy("google");
    try {
      if (await signInWithGoogle(client, config.googleClientId!, locale))
        finish();
    } catch {
      setError(own.googleFailed);
    } finally {
      setBusy(null);
    }
  }

  function change(next: typeof mode) {
    setMode(next);
    setError("");
    setSent(false);
  }

  if (sent)
    return (
      <FormScreen>
        <Stack.Screen options={{ title: "" }} />
        <Text size={22} weight="semibold">
          {t.checkEmailTitle}
        </Text>
        <Text size={16}>{own.checkMail}</Text>
        <Button title={own.toLogin} onPress={() => change("login")} />
      </FormScreen>
    );
  return (
    <FormScreen>
      <Stack.Screen
        options={{ title: register ? t.register : own.loginTitle }}
      />
      {config.googleClientId && Platform.OS !== "web" && (
        <>
          <Button
            kind="outline"
            title={t.google}
            busy={busy === "google"}
            disabled={busy !== null}
            onPress={() => void google()}
          />
          <Text size={14} tone="soft" style={{ textAlign: "center" }}>
            {own.or}
          </Text>
        </>
      )}
      <Field
        label={t.email}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        maxLength={254}
        testID="email"
        style={{ textAlign: "left", writingDirection: "ltr" }}
      />
      <View style={{ gap: 4 }}>
        <Field
          label={t.password}
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete={register ? "new-password" : "current-password"}
          autoCorrect={false}
          secureTextEntry={!visible}
          onSubmitEditing={() => void submit()}
          testID="password"
          style={{ textAlign: "left", writingDirection: "ltr" }}
        />
        {register && (
          <Text size={13} tone="soft">
            {t.passwordHint}
          </Text>
        )}
        <TextButton
          title={visible ? t.hidePassword : t.showPassword}
          onPress={() => setVisible(!visible)}
        />
      </View>
      {register && (
        <ConsentBoxes
          terms={terms}
          marketing={marketing}
          onTerms={setTerms}
          onMarketing={setMarketing}
        />
      )}
      {error !== "" && (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      <Button
        title={register ? t.register : t.login}
        busy={busy === "email"}
        disabled={busy !== null}
        onPress={() => void submit()}
        testID="submit"
      />
      <TextButton
        title={register ? own.haveAccount : own.noAccount}
        onPress={() => change(register ? "login" : "register")}
      />
      {!register && (
        <TextButton
          title={own.forgot}
          onPress={() => openSite(`/${locale}/forgot-password`)}
        />
      )}
    </FormScreen>
  );
}

function TextButton({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <Tap
      onPress={onPress}
      style={{
        alignSelf: "flex-start",
        borderRadius: 10,
        justifyContent: "center",
        minHeight: 44,
      }}
    >
      <Text weight="medium" tone="primary">
        {title}
      </Text>
    </Tap>
  );
}
