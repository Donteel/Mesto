import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { feedMessages } from "@/features/feed/messages";
import { useApp } from "~/app-state";
import { useFeed } from "~/data";
import { PostCard } from "~/post-card";
import { useTheme } from "~/theme";
import { Chip, Loading, Notice, Offline, Text } from "~/ui";

export default function Feed() {
  const { colors } = useTheme();
  const { locale } = useApp();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<"offer" | null>(null);
  const feed = useFeed(null, kind);
  const t = feedMessages[locale];
  const posts = feed.data?.pages.flat() ?? [];
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ gap: 12, padding: 16, paddingBottom: 4, paddingTop: 10 }}>
        <Text
          size={26}
          weight="semibold"
          accessibilityRole="header"
          style={{ letterSpacing: -0.6 }}
        >
          {t.feedTitle}
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {([null, "offer"] as const).map((item) => (
            <Chip
              key={item ?? "all"}
              framed
              title={item ? t.offers : t.all}
              selected={kind === item}
              onPress={() => setKind(item)}
            />
          ))}
        </View>
      </View>
      {feed.isPending ? (
        <Loading />
      ) : feed.isError && !posts.length ? (
        <Offline onRetry={() => void feed.refetch()} />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(post) => post.id}
          renderItem={({ item }) => <PostCard post={item} />}
          contentContainerStyle={{ flexGrow: 1, gap: 12, padding: 16 }}
          onEndReachedThreshold={0.6}
          onEndReached={() => {
            if (feed.hasNextPage && !feed.isFetchingNextPage)
              void feed.fetchNextPage();
          }}
          refreshControl={
            <RefreshControl
              refreshing={feed.isRefetching && !feed.isFetchingNextPage}
              onRefresh={() => void feed.refetch()}
              colors={[colors.primary]}
              progressBackgroundColor={colors.surface}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={<Notice title={t.empty} />}
          ListFooterComponent={
            feed.isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} />
            ) : undefined
          }
        />
      )}
    </View>
  );
}
