import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { accountMessages } from "@/features/account/messages";
import { identityNameSchema } from "@/features/account/schema";
import { profileMessages } from "@/features/profiles/messages";
import { askSite, ApiError } from "~/api";
import { useApp, useSite } from "~/app-state";
import { confirmed, useLeaveGuard } from "~/ask";
import { useAccount } from "~/data";
import { FormScreen } from "~/form-screen";
import { ListCard, Row } from "~/parts";
import { pickPhoto } from "~/pick";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { toast } from "~/toast";
import { Avatar, Button, Card, Field, Loading, Offline, Text } from "~/ui";

export default function Account() {
  const router = useRouter();
  const { client } = useSite();
  const { locale, session } = useApp();
  const account = useAccount();
  const t = strings[locale];
  if (!session) return null;
  if (!account.data)
    return account.isPending ? (
      <Loading />
    ) : (
      <Offline onRetry={() => void account.refetch()} />
    );
  const me = account.data;
  return (
    <FormScreen>
      <Stack.Screen options={{ title: t.accountData }} />
      {/* A master's name and photo belong to the page and are changed there. */}
      {me.page ? (
        <ListCard>
          {[
            <Row
              key="page"
              icon="user"
              title={profileMessages[locale].displayName}
              note={me.page.name}
              onPress={() => router.push("/page/main")}
            />,
          ]}
        </ListCard>
      ) : (
        <Identity
          key={me.revision}
          name={me.name}
          avatar={me.avatar}
          revision={me.revision}
        />
      )}
      <Card style={{ gap: 4 }}>
        <Text size={13} tone="soft">
          {accountMessages[locale].signedInAs}
        </Text>
        <Text size={16} selectable>
          {session.user.email}
        </Text>
      </Card>
      <ListCard>
        {[
          <Row
            key="sessions"
            icon="signOut"
            title={t.sessions}
            forward={false}
            testID="sessions"
            onPress={() =>
              confirmed(
                t.sessionsConfirm,
                t.signOut,
                t.cancel,
                () =>
                  void client.auth
                    .signOut({ scope: "others" })
                    .then(({ error }) =>
                      toast(error ? t.failed : t.sessionsDone, Boolean(error)),
                    ),
              )
            }
          />,
          <Row
            key="delete"
            icon="trash"
            danger
            title={t.deleteAccount}
            onPress={() => router.push("/settings/delete")}
            testID="settings-delete"
          />,
        ]}
      </ListCard>
    </FormScreen>
  );
}

function Identity({
  name,
  avatar,
  revision,
}: {
  name: string;
  avatar: string | null;
  revision: number;
}) {
  const queries = useQueryClient();
  const site = useSite();
  const { locale } = useApp();
  const t = strings[locale];
  const words = accountMessages[locale];
  const photo = profileMessages[locale];
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState<"name" | "photo" | null>(null);
  const [error, setError] = useState("");
  const changed = value.trim() !== name;
  useLeaveGuard(changed && busy === null);

  const fresh = () => queries.invalidateQueries({ queryKey: ["account"] });
  async function save() {
    const parsed = identityNameSchema.safeParse(value);
    if (!parsed.success) return setError(words.invalid);
    setBusy("name");
    setError("");
    const result = await site.client.rpc("save_account_identity", {
      expected_revision: revision,
      new_display_name: parsed.data,
    });
    if (result.error) {
      setBusy(null);
      setError(words.unavailable);
    } else toast(words.saved);
    await fresh();
    setBusy(null);
  }
  async function change(run: () => Promise<unknown>) {
    setBusy("photo");
    try {
      await run();
      toast(words.saved);
    } catch (reason) {
      const code = reason instanceof ApiError ? reason.code : "unavailable";
      toast(
        code in photo && typeof photo[code as "busy"] === "string"
          ? photo[code as "busy"]
          : words.unavailable,
        true,
      );
    }
    await fresh();
    setBusy(null);
  }
  return (
    <Card style={{ gap: 18 }}>
      <View style={{ alignItems: "center", flexDirection: "row", gap: 16 }}>
        <Avatar name={value || "M"} path={avatar} size={80} />
        <View style={{ flex: 1, gap: 8 }}>
          <Button
            small
            kind="outline"
            title={t.choosePhoto}
            busy={busy === "photo"}
            disabled={busy !== null || changed}
            onPress={() =>
              void pickPhoto([1, 1])
                .catch(() => {
                  toast(photo.damaged, true);
                  return null;
                })
                .then(
                  (picked) =>
                    picked &&
                    change(() =>
                      askSite(site, "/api/account/avatar", {
                        file: picked.upload,
                        revision: String(revision),
                      }),
                    ),
                )
            }
          />
          {avatar && (
            <Button
              small
              kind="danger"
              title={t.removePhoto}
              disabled={busy !== null || changed}
              onPress={() =>
                void change(() =>
                  askSite(
                    site,
                    "/api/account/identity",
                    {},
                    { json: { revision, removeAvatar: true } },
                  ),
                )
              }
            />
          )}
        </View>
      </View>
      <Field
        label={words.name}
        value={value}
        onChangeText={setValue}
        maxLength={80}
        autoComplete="name"
        error={error}
        testID="account-name"
      />
      <Button
        title={t.save}
        busy={busy === "name"}
        disabled={!changed || busy !== null}
        onPress={() => void save()}
        testID="account-save"
      />
    </Card>
  );
}
