import { useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palettes } from "@/features/appearance/palettes";
import { identityNameSchema } from "@/features/account/schema";
import { chatMessages } from "@/features/messages/messages";
import { useApp, useSite, type ThemeMode } from "~/app-state";
import { paletteColors } from "~/colors";
import { useAccount } from "~/data";
import { openSite } from "~/links";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Button, Card, Chip, Field, Icon, Tap, Text } from "~/ui";

export default function Settings() {
  const { locale, session } = useApp();
  const insets = useSafeAreaInsets();
  const me = useAccount().data;
  const t = strings[locale];
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        gap: 16,
        padding: 16,
        paddingBottom: insets.bottom + 16,
      }}
    >
      {/* A master's name belongs to the page and is changed there. */}
      {session && me && !me.page && (
        <Card style={{ gap: 14 }}>
          <NameForm key={me.revision} name={me.name} revision={me.revision} />
        </Card>
      )}
      <Look />
      <Card style={styles.list}>
        <Row title={t.terms} onPress={() => openSite(`/${locale}/terms`)} />
        <Row title={t.privacy} onPress={() => openSite(`/${locale}/privacy`)} />
        {session && (
          <Row
            title={t.deleteAccount}
            onPress={() => openSite(`/${locale}/settings`)}
          />
        )}
      </Card>
      {session && <SignOut />}
      <Text size={13} tone="soft" style={{ textAlign: "center" }}>
        {`${t.version} ${Constants.expoConfig?.version ?? ""}`}
      </Text>
    </ScrollView>
  );
}

function NameForm({ name, revision }: { name: string; revision: number }) {
  const queries = useQueryClient();
  const { client } = useSite();
  const { locale } = useApp();
  const t = strings[locale];
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changed = value.trim() !== name;
  async function save() {
    const parsed = identityNameSchema.safeParse(value);
    if (!parsed.success) return setError(chatMessages[locale].invalid);
    setBusy(true);
    setError("");
    const result = await client.rpc("save_account_identity", {
      expected_revision: revision,
      new_display_name: parsed.data,
    });
    if (result.error) setError(chatMessages[locale].unavailable);
    await queries.invalidateQueries({ queryKey: ["account"] });
    setBusy(false);
  }
  return (
    <>
      <Field
        label={t.name}
        value={value}
        onChangeText={setValue}
        maxLength={80}
        autoComplete="name"
      />
      {error !== "" && <Text tone="danger">{error}</Text>}
      {changed && (
        <Button title={t.save} busy={busy} onPress={() => void save()} />
      )}
    </>
  );
}

function SignOut() {
  const queries = useQueryClient();
  const { client } = useSite();
  const router = useRouter();
  const t = strings[useApp().locale];
  const [busy, setBusy] = useState(false);
  return (
    <Button
      kind="outline"
      title={t.signOut}
      busy={busy}
      onPress={async () => {
        setBusy(true);
        await client.auth.signOut({ scope: "local" });
        // Nothing of this person stays for the next one on the phone.
        queries.removeQueries({ queryKey: ["chat"] });
        queries.removeQueries({ queryKey: ["account"] });
        router.back();
      }}
    />
  );
}

function Look() {
  const { dark } = useTheme();
  const { locale, mode, palette, session, change } = useApp();
  const { client } = useSite();
  const t = strings[locale];
  const modes: [ThemeMode, string][] = [
    ["auto", t.themeAuto],
    ["light", t.themeLight],
    ["dark", t.themeDark],
  ];
  return (
    <Card style={{ gap: 18 }}>
      <Group title={t.language}>
        {(["ru", "he"] as const).map((item) => (
          <Chip
            key={item}
            title={item === "ru" ? "Русский" : "עברית"}
            selected={item === locale}
            onPress={async () => {
              if (item === locale) return;
              // Letters and the team's messages follow the chosen language.
              if (session)
                await client.auth
                  .updateUser({ data: { locale: item } })
                  .catch(() => undefined);
              change({ locale: item });
            }}
          />
        ))}
      </Group>
      <Group title={t.theme}>
        {modes.map(([item, title]) => (
          <Chip
            key={item}
            title={title}
            selected={item === mode}
            onPress={() => change({ mode: item })}
          />
        ))}
      </Group>
      <Group title={t.palette}>
        {palettes.map((item) => (
          <Tap
            key={item.id}
            accessibilityLabel={item.name[locale]}
            accessibilityState={{ selected: item.id === palette }}
            onPress={() => change({ palette: item.id })}
            style={[
              styles.swatch,
              {
                backgroundColor:
                  paletteColors[item.id][dark ? "dark" : "light"].primary,
              },
            ]}
          >
            {item.id === palette && (
              <Icon
                name="check"
                color={
                  paletteColors[item.id][dark ? "dark" : "light"]
                    .primaryForeground
                }
              />
            )}
          </Tap>
        ))}
      </Group>
    </Card>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text weight="medium">{title}</Text>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

function Row({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} style={styles.row}>
      <Text size={16} style={{ flex: 1 }}>
        {title}
      </Text>
      <Icon name="forward" size={18} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  list: { overflow: "hidden", padding: 0 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 54,
    paddingHorizontal: 16,
  },
  swatch: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
});
