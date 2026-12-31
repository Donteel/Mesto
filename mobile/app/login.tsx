import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { authMessages } from "@/features/auth/messages";
import { authSchema } from "@/features/auth/schema";
import { useApp, useSite } from "~/app-state";
import { ConsentBoxes } from "~/checkbox";
import { FormScreen } from "~/form-screen";
import { openSite } from "~/links";
import { TextLink } from "~/parts";
import { signInWithGoogle } from "~/sign-in";
import { SITE } from "~/site";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Button, Card, Field, PasswordField, Text } from "~/ui";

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
  const { colors } = useTheme();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        <Card style={styles.card}>
          <Text size={26} weight="semibold" accessibilityRole="header">
            {t.checkEmailTitle}
          </Text>
          <Text size={16}>{own.checkMail}</Text>
          <Button title={own.toLogin} onPress={() => change("login")} />
        </Card>
      </FormScreen>
    );
  return (
    <FormScreen>
      <Card style={styles.card}>
        <Text size={28} weight="semibold" accessibilityRole="header">
          {register ? t.register : t.login}
        </Text>
        {config.googleClientId && Platform.OS !== "web" && (
          <>
            <Button
              kind="outline"
              title={t.google}
              icon={<GoogleLogo />}
              busy={busy === "google"}
              disabled={busy !== null}
              onPress={() => void google()}
            />
            <View style={styles.or}>
              <View style={[styles.line, { backgroundColor: colors.border }]} />
              <Text size={14} tone="soft">
                {t.orEmail}
              </Text>
              <View style={[styles.line, { backgroundColor: colors.border }]} />
            </View>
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
        <PasswordField
          label={t.password}
          hint={register ? t.passwordHint : undefined}
          value={password}
          onChangeText={setPassword}
          autoComplete={register ? "new-password" : "current-password"}
          onSubmitEditing={() => void submit()}
          testID="password"
        />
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
          title={t.submit}
          busy={busy === "email"}
          disabled={busy !== null}
          onPress={() => void submit()}
          testID="submit"
        />
        <View style={styles.links}>
          <TextLink
            title={register ? own.haveAccount : t.register}
            onPress={() => change(register ? "login" : "register")}
          />
          {!register && (
            <TextLink
              title={t.forgot}
              onPress={() => openSite(`/${locale}/forgot-password`)}
            />
          )}
        </View>
      </Card>
    </FormScreen>
  );
}

function GoogleLogo() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8L20 3.1A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { gap: 18, padding: 22 },
  line: { flex: 1, height: 1 },
  links: { columnGap: 24, flexDirection: "row", flexWrap: "wrap" },
  or: { alignItems: "center", flexDirection: "row", gap: 14 },
});
