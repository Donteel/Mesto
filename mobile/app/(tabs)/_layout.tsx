import { Tabs } from "expo-router";
import { useApp, useSite } from "~/app-state";
import { useUnread } from "~/data";
import { strings } from "~/strings";
import { alpha, useTheme } from "~/theme";
import { fonts, Icon, type IconName } from "~/ui";

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Icon name={name} color={String(color)} size={24} />;
  };

export default function TabsLayout() {
  const { colors } = useTheme();
  const { locale } = useApp();
  const { config } = useSite();
  const unread = useUnread().data ?? 0;
  const t = strings[locale];
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primary,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: alpha(colors.foreground, 0.65),
        tabBarBadgeStyle: {
          backgroundColor: colors.primary,
          color: colors.primaryForeground,
          fontFamily: fonts.medium,
          fontSize: 11,
        },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t.search, tabBarIcon: icon("search") }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: t.feed,
          tabBarIcon: icon("feed"),
          href: config.feed ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: t.messages,
          tabBarIcon: icon("chat"),
          tabBarBadge: unread > 0 ? (unread > 99 ? "99+" : unread) : undefined,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: t.account, tabBarIcon: icon("user") }}
      />
    </Tabs>
  );
}
