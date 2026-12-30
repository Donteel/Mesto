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
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Loading, Notice, Offline, Text } from "~/ui";

export default function Feed() {
  const { colors } = useTheme();
  const { locale } = useApp();
  const insets = useSafeAreaInsets();
  const feed = useFeed(null);
  const posts = feed.data?.pages.flat() ?? [];
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <Text
        size={24}
        weight="semibold"
        accessibilityRole="header"
        style={{ paddingHorizontal: 16, paddingVertical: 10 }}
      >
        {strings[locale].feed}
      </Text>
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
          ListEmptyComponent={<Notice title={feedMessages[locale].empty} />}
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
