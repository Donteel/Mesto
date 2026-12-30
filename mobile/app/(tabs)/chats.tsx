import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { chatMessages } from "@/features/messages/messages";
import { chatDay, chatTime } from "@/features/messages/presentation";
import type { ThreadSummary } from "@/features/messages/schema";
import { teamCardPreview, teamMessages } from "@/features/messages/team";
import { useApp } from "~/app-state";
import { useThreads } from "~/data";
import { shortDate } from "~/dates";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Avatar, Loading, Notice, Offline, Tap, Text } from "~/ui";

export default function Chats() {
  const { colors } = useTheme();
  const { locale, session, sessionReady } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const chats = useThreads();
  const threads = [
    ...new Map(
      chats.data?.pages.flatMap((page) =>
        page.threads.map((thread) => [thread.id, thread] as const),
      ),
    ).values(),
  ];
  const t = strings[locale];
  let content;
  if (!sessionReady) content = <Loading />;
  else if (!session)
    content = (
      <Notice
        title={t.guestTitle}
        action={t.toLogin}
        onAction={() => router.push("/login")}
      />
    );
  else if (chats.isPending) content = <Loading />;
  else if (chats.isError && !threads.length)
    content = <Offline onRetry={() => void chats.refetch()} />;
  else
    content = (
      <FlatList
        data={threads}
        keyExtractor={(thread) => thread.id}
        renderItem={({ item }) => <ThreadRow thread={item} />}
        contentContainerStyle={{ flexGrow: 1 }}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (chats.hasNextPage && !chats.isFetchingNextPage)
            void chats.fetchNextPage();
        }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => void chats.refetch()}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={<Notice title={chatMessages[locale].empty} />}
        ListFooterComponent={
          chats.isFetchingNextPage ? (
            <ActivityIndicator color={colors.primary} />
          ) : undefined
        }
      />
    );
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <Text
        size={24}
        weight="semibold"
        accessibilityRole="header"
        style={{ paddingHorizontal: 16, paddingVertical: 10 }}
      >
        {t.messages}
      </Text>
      {content}
    </View>
  );
}

function ThreadRow({ thread }: { thread: ThreadSummary }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { locale } = useApp();
  const t = chatMessages[locale];
  const label = thread.peer_deleted
    ? t.accountDeleted
    : thread.team
      ? teamMessages[locale].name
      : thread.label;
  const preview =
    thread.blocked_by_me || thread.blocked_by_other
      ? t.chatBlocked
      : thread.team_card
        ? teamCardPreview(thread.team_card, locale)
        : (thread.last_body ?? "");
  const today =
    chatDay(thread.updated_at) === chatDay(new Date().toISOString());
  const unread = thread.unread_count > 0;
  return (
    <Tap
      onPress={() => router.push(`/messages/${thread.id}`)}
      accessibilityLabel={label}
      style={styles.row}
    >
      <Avatar
        name={label}
        path={thread.avatar_url ?? null}
        size={54}
        team={thread.team}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.line}>
          <Text
            size={16}
            weight={unread ? "semibold" : "medium"}
            numberOfLines={1}
            style={{ flex: 1 }}
          >
            {label}
          </Text>
          <Text size={13} tone="soft">
            {today
              ? chatTime(thread.updated_at, locale)
              : shortDate(thread.updated_at)}
          </Text>
        </View>
        <View style={styles.line}>
          <Text
            size={14}
            tone={unread ? "foreground" : "soft"}
            numberOfLines={1}
            style={{ flex: 1 }}
          >
            {preview.replace(/\s+/g, " ")}
          </Text>
          {unread && (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <Text size={12} weight="medium" tone="onPrimary">
                {thread.unread_count > 99 ? "99+" : String(thread.unread_count)}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    borderRadius: 11,
    justifyContent: "center",
    minHeight: 22,
    minWidth: 22,
    paddingHorizontal: 6,
  },
  line: { alignItems: "center", flexDirection: "row", gap: 10 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
});
