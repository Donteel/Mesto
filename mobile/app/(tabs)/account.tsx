import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { paletteForColor } from "@/features/appearance/palettes";
import { useApp } from "~/app-state";
import { useAccount, useMaster } from "~/data";
import { openSite, shareMaster } from "~/links";
import { MasterPage } from "~/master-page";
import { PaletteScope } from "~/palette-scope";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Avatar, Button, IconButton, Loading, Offline, Text } from "~/ui";

export default function Account() {
  const { locale, session, sessionReady } = useApp();
  const router = useRouter();
  const account = useAccount();
  const t = strings[locale];
  if (!sessionReady || (session && account.isPending))
    return (
      <Plain>
        <Loading />
      </Plain>
    );
  if (!session)
    return (
      <Plain>
        <Button title={t.toLogin} onPress={() => router.push("/login")} />
      </Plain>
    );
  if (!account.data)
    return (
      <Plain>
        <Offline onRetry={() => void account.refetch()} />
      </Plain>
    );
  const { page, name, avatar } = account.data;
  if (page?.slug) return <OwnPage slug={page.slug} />;
  const email = session.user.email ?? "";
  const title = page?.name || name || email;
  return (
    <Plain>
      <Avatar name={title} path={avatar} size={92} />
      <View style={{ gap: 4 }}>
        <Text size={24} weight="semibold" numberOfLines={2}>
          {title}
        </Text>
        {title !== email && (
          <Text tone="soft" numberOfLines={1}>
            {email}
          </Text>
        )}
        {page && <Text tone="soft">{t.hiddenPage}</Text>}
      </View>
      <Button
        kind={page ? "outline" : "primary"}
        title={page ? t.editPage : t.createPage}
        onPress={() =>
          openSite(`/${locale}/dashboard${page ? "" : "/profile"}`)
        }
      />
    </Plain>
  );
}

/** The master sees the same page as everybody else. */
function OwnPage({ slug }: { slug: string }) {
  const t = strings[useApp().locale];
  const master = useMaster(slug);
  if (!master.data)
    return (
      <Plain>
        {master.isPending ? (
          <Loading />
        ) : (
          <Offline onRetry={() => void master.refetch()} />
        )}
      </Plain>
    );
  const { data } = master;
  return (
    <PaletteScope palette={paletteForColor(data.theme_color).id}>
      <MasterPage
        master={data}
        own
        top={
          <Top>
            <IconButton
              name="share"
              title={t.share}
              onPress={() => shareMaster(data.slug, data.display_name)}
            />
          </Top>
        }
      />
    </PaletteScope>
  );
}

function Top({ children }: { children?: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const t = strings[useApp().locale];
  return (
    <View
      style={[
        styles.top,
        { backgroundColor: colors.background, paddingTop: insets.top + 4 },
      ]}
    >
      <Text
        size={24}
        weight="semibold"
        accessibilityRole="header"
        style={{ flex: 1 }}
      >
        {t.account}
      </Text>
      {children}
      <IconButton
        name="settings"
        title={t.settings}
        testID="settings"
        onPress={() => router.push("/settings")}
      />
    </View>
  );
}

function Plain({ children }: { children: ReactNode }) {
  return (
    <>
      <Top />
      <ScrollView contentContainerStyle={styles.plain}>{children}</ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  plain: { flexGrow: 1, gap: 16, padding: 16 },
  top: {
    alignItems: "center",
    flexDirection: "row",
    paddingBottom: 6,
    paddingEnd: 6,
    paddingStart: 16,
  },
});
