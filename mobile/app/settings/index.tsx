import { useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { legalLabels } from "@/features/legal/content";
import { hasPassword } from "~/account";
import { useApp, useSite, type ThemeMode } from "~/app-state";
import { confirmed } from "~/ask";
import { useAccount, useThreads } from "~/data";
import { ListCard, Row, SectionTitle, Segmented } from "~/parts";
import { PalettePicker } from "~/palette-picker";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { toast } from "~/toast";
import { Avatar, Button, Card, Text } from "~/ui";

const languages = [
  ["ru", "Русский"],
  ["he", "עברית"],
] as const;

export default function Settings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, session } = useApp();
  const me = useAccount().data;
  const t = strings[locale];
  const legal = legalLabels[locale];
  // The team can be written to only where it has already written first.
  const team = useThreads()
    .data?.pages.flatMap((page) => page.threads)
    .find((thread) => thread.team);
  return (
    <ScrollView
      contentContainerStyle={[
        styles.page,
        { paddingBottom: insets.bottom + 24 },
      ]}
    >
      <Stack.Screen options={{ title: t.settings }} />
      {session ? (
        <>
          <View style={styles.part}>
            <Card style={styles.me}>
              <Avatar
                name={me?.page?.name || me?.name || session.user.email || ""}
                path={me?.page?.avatar ?? me?.avatar ?? null}
                mine={Boolean(me?.page?.avatar)}
                size={56}
              />
              <View style={{ flex: 1 }}>
                <Text size={17} weight="semibold" numberOfLines={1}>
                  {me?.page?.name || me?.name || session.user.email}
                </Text>
                <Text size={14} tone="soft" numberOfLines={1}>
                  {session.user.email}
                </Text>
              </View>
            </Card>
            <ListCard>
              {[
                <Row
                  key="account"
                  icon="user"
                  title={t.accountData}
                  onPress={() => router.push("/settings/account")}
                  testID="settings-account"
                />,
                me?.page && (
                  <Row
                    key="page"
                    icon="edit"
                    title={t.myPage}
                    onPress={() => router.push("/page")}
                    testID="settings-page"
                  />
                ),
                hasPassword(session) && (
                  <Row
                    key="password"
                    icon="lock"
                    title={t.changePassword}
                    onPress={() => router.push("/settings/password")}
                    testID="settings-password"
                  />
                ),
                <Row
                  key="notifications"
                  icon="bell"
                  title={t.notifications}
                  onPress={() => router.push("/settings/notifications")}
                  testID="settings-notifications"
                />,
                <Row
                  key="privacy"
                  icon="eye"
                  title={t.privacyTitle}
                  onPress={() => router.push("/settings/privacy")}
                  testID="settings-privacy"
                />,
              ]}
            </ListCard>
          </View>
        </>
      ) : (
        <Button title={t.toLogin} onPress={() => router.push("/login")} />
      )}
      <Look />
      <View style={styles.part}>
        <SectionTitle title={t.aboutApp} />
        <ListCard>
          {[
            <Row
              key="about"
              icon="info"
              title={t.aboutApp}
              note={`${t.version} ${Constants.expoConfig?.version ?? ""}`}
              onPress={() => router.push("/about")}
            />,
            team && (
              <Row
                key="team"
                icon="chat"
                title={t.contactTeam}
                onPress={() =>
                  router.push({
                    pathname: "/messages/[id]",
                    params: { id: team.id },
                  })
                }
              />
            ),
            <Row
              key="privacy"
              icon="document"
              title={legal.privacy}
              onPress={() => router.push("/legal/privacy")}
              testID="legal-privacy"
            />,
            <Row
              key="terms"
              icon="document"
              title={legal.terms}
              onPress={() => router.push("/legal/terms")}
            />,
          ]}
        </ListCard>
      </View>
      {session && <SignOut />}
    </ScrollView>
  );
}

function SignOut() {
  const queries = useQueryClient();
  const { client } = useSite();
  const router = useRouter();
  const t = strings[useApp().locale];
  const [busy, setBusy] = useState(false);
  async function leave() {
    setBusy(true);
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) {
      setBusy(false);
      return toast(t.failed, true);
    }
    // Nothing of this person stays for the next one on the phone.
    for (const key of ["chat", "account", "own"])
      queries.removeQueries({ queryKey: [key] });
    router.back();
  }
  return (
    <Button
      kind="danger"
      title={t.signOut}
      busy={busy}
      testID="sign-out"
      onPress={() =>
        confirmed(t.signOutConfirm, t.signOut, t.cancel, () => void leave())
      }
    />
  );
}

function Look() {
  const { locale, mode, palette, session, change } = useApp();
  const { client } = useSite();
  const t = strings[locale];
  const modes: [ThemeMode, string][] = [
    ["auto", t.themeAuto],
    ["light", t.themeLight],
    ["dark", t.themeDark],
  ];
  return (
    <View style={styles.part}>
      <SectionTitle title={t.look} />
      <Card style={{ gap: 18 }}>
        <Group title={t.language}>
          <Segmented
            label={t.language}
            options={languages}
            value={locale}
            onChange={(next) => {
              // Letters and the team's messages follow the chosen language.
              const told = session
                ? client.auth.updateUser({ data: { locale: next } })
                : Promise.resolve();
              void Promise.resolve(told)
                .catch(() => undefined)
                .then(() => change({ locale: next }));
            }}
          />
        </Group>
        <Group title={t.theme}>
          <Segmented
            label={t.theme}
            options={modes}
            value={mode}
            onChange={(next) => change({ mode: next })}
          />
        </Group>
        <Group title={t.palette}>
          <PalettePicker
            value={palette}
            onChange={(next) => change({ palette: next })}
          />
        </Group>
      </Card>
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text size={14} weight="medium">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  me: { alignItems: "center", flexDirection: "row", gap: 14 },
  page: { gap: 28, padding: 16 },
  part: { gap: 12 },
});
