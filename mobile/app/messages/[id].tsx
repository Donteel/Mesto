import { useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState as Lifecycle,
  FlatList,
  KeyboardAvoidingView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  prepareChatAttempt,
  type ChatAttempt,
} from "@/features/messages/attempt";
import { chatMessages } from "@/features/messages/messages";
import { chatDate, chatDay, chatTime } from "@/features/messages/presentation";
import type { ChatMessage } from "@/features/messages/schema";
import { teamMessages } from "@/features/messages/team";
import { useApp, useSite } from "~/app-state";
import { chatError } from "~/chat";
import { Composer } from "~/composer";
import { chatKeys, readMessages, readThread } from "~/data";
import { ProductLine } from "~/product-line";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { TeamCardView } from "~/team-card";
import { alpha, useTheme } from "~/theme";
import { Avatar, Icon, Loading, Notice, Offline, Tap, Text } from "~/ui";

const POLL = 8_000;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, sessionReady, locale } = useApp();
  const router = useRouter();
  if (!sessionReady) return <Loading />;
  if (!session)
    return (
      <Notice
        title={strings[locale].guestTitle}
        action={strings[locale].toLogin}
        onAction={() => router.push("/login")}
      />
    );
  return <Room key={id} id={id} userId={session.user.id} />;
}

function Room({ id, userId }: { id: string; userId: string }) {
  const router = useRouter();
  const queries = useQueryClient();
  const header = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const { client } = useSite();
  const { locale } = useApp();
  const { colors } = useTheme();
  const t = chatMessages[locale];
  const thread = useQuery({
    queryKey: chatKeys.thread(userId, id),
    queryFn: () => readThread(client, id, userId),
    refetchInterval: POLL,
  });
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [older, setOlder] = useState(false);
  const [readingOlder, setReadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<ChatAttempt | null>(null);
  const started = useRef(false);
  const read = useRef(0);

  const add = useCallback(
    (next: ChatMessage[]) =>
      setMessages((old) =>
        [
          ...new Map(
            [...(old ?? []), ...next].map((message) => [message.id, message]),
          ).values(),
        ].sort((a, b) => b.id - a.id),
      ),
    [],
  );
  const refresh = useCallback(async () => {
    if (Lifecycle.currentState !== "active") return;
    try {
      const page = await readMessages(client, id, userId, null);
      add(page.messages);
      if (!started.current) setOlder(page.more);
      started.current = true;
      setError("");
      const last = page.messages[0]?.id ?? 0;
      if (last > read.current) {
        const { error: refused } = await client.rpc("mark_chat_read", {
          target_thread: id,
          message_id: last,
        });
        if (!refused) {
          read.current = last;
          void queries.invalidateQueries({
            queryKey: chatKeys.unread(userId),
          });
          void queries.invalidateQueries({
            queryKey: chatKeys.threads(userId),
          });
        }
      }
    } catch {
      setError(t.unavailable);
    }
  }, [add, client, id, queries, t, userId]);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), POLL);
    const lifecycle = Lifecycle.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      lifecycle.remove();
    };
  }, [refresh]);

  async function readOlder() {
    const last = messages?.[messages.length - 1];
    if (!older || readingOlder || !last) return;
    setReadingOlder(true);
    try {
      const page = await readMessages(client, id, userId, last.id);
      add(page.messages);
      setOlder(page.more);
    } catch {
      setError(t.unavailable);
    } finally {
      setReadingOlder(false);
    }
  }
  async function send() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    // A lost answer is sent again under the same number, never twice.
    attempt.current = prepareChatAttempt(
      attempt.current,
      { text: body },
      randomUUID(),
    );
    const { data, error: refused } = await client.rpc("send_chat_message", {
      target_thread: id,
      message_body: body,
      request_nonce: attempt.current.nonce,
    });
    setBusy(false);
    if (refused) {
      setError(chatError(refused.code, locale));
      return;
    }
    attempt.current = null;
    setText("");
    add([
      { id: data, text: body, mine: true, createdAt: new Date().toISOString() },
    ]);
    void queries.invalidateQueries({ queryKey: chatKeys.threads(userId) });
  }

  const info = thread.data;
  const label = !info
    ? ""
    : info.peerDeleted
      ? t.accountDeleted
      : info.team
        ? teamMessages[locale].name
        : info.label;
  async function block(blocked: boolean) {
    const { error: refused } = await client.rpc("set_chat_blocked", {
      target_thread: id,
      blocked,
    });
    if (refused) setError(chatError(refused.code, locale));
    void queries.invalidateQueries({ queryKey: ["chat"] });
  }
  const askBlock = () =>
    info?.blockedByMe
      ? void block(false)
      : Alert.alert(strings[locale].blockTitle, undefined, [
          { text: strings[locale].cancel, style: "cancel" },
          {
            text: t.block,
            style: "destructive",
            onPress: () => void block(true),
          },
        ]);

  const closed = useMemo(() => {
    if (!info) return null;
    if (info.peerDeleted) return t.deletedClosed;
    if (info.blockedByMe) return t.ownBlocked;
    return info.blockedByOther ? t.otherBlocked : null;
  }, [info, t]);

  if (thread.isPending) return <Loading />;
  if (thread.isError && !info)
    return <Offline onRetry={() => void thread.refetch()} />;
  if (!info) return <Notice title={t.missing} />;
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={header}
      style={{ flex: 1 }}
    >
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Tap
              dim={false}
              disabled={info.team || info.peerDeleted || info.professional}
              onPress={() => router.push(`/p/${info.slug}`)}
              accessibilityLabel={label}
              style={styles.title}
            >
              <Avatar
                name={label}
                path={info.avatar}
                size={38}
                team={info.team}
              />
              <Text
                size={17}
                weight="semibold"
                numberOfLines={1}
                style={{ flexShrink: 1 }}
              >
                {label}
              </Text>
            </Tap>
          ),
          headerRight:
            info.team || info.peerDeleted
              ? undefined
              : () => (
                  <Tap
                    onPress={askBlock}
                    accessibilityLabel={info.blockedByMe ? t.unblock : t.block}
                    style={styles.round}
                  >
                    <Icon
                      name="block"
                      color={info.blockedByMe ? colors.danger : undefined}
                    />
                  </Tap>
                ),
        }}
      />
      {messages === null ? (
        error ? (
          <Offline onRetry={() => void refresh()} />
        ) : (
          <Loading />
        )
      ) : (
        <FlatList
          inverted
          data={messages}
          keyExtractor={(message) => String(message.id)}
          contentContainerStyle={{ gap: 6, padding: 12 }}
          keyboardShouldPersistTaps="handled"
          onEndReachedThreshold={0.4}
          onEndReached={() => void readOlder()}
          renderItem={({ item, index }) => (
            <Bubble
              message={item}
              read={item.id <= info.otherReadId}
              newDay={
                !messages[index + 1] ||
                chatDay(messages[index + 1].createdAt) !==
                  chatDay(item.createdAt)
              }
            />
          )}
          ListFooterComponent={
            readingOlder ? (
              <ActivityIndicator color={colors.primary} />
            ) : undefined
          }
        />
      )}
      {error !== "" && messages !== null && (
        <Text tone="danger" size={14} style={styles.error}>
          {error}
        </Text>
      )}
      {closed ? (
        <View
          style={{
            backgroundColor: colors.muted,
            padding: 16,
            paddingBottom: insets.bottom + 16,
          }}
        >
          <Text style={{ textAlign: "center" }}>{closed}</Text>
        </View>
      ) : (
        <Composer
          text={text}
          onChange={setText}
          onSend={() => void send()}
          busy={busy}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function Bubble({
  message,
  read,
  newDay,
}: {
  message: ChatMessage;
  read: boolean;
  newDay: boolean;
}) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const t = chatMessages[locale];
  const tone = message.mine ? "onPrimary" : "foreground";
  const faint = message.mine
    ? colors.primaryForeground
    : alpha(colors.foreground, 0.7);
  return (
    <View>
      {newDay && (
        <Text size={13} tone="soft" style={styles.date}>
          {chatDate(message.createdAt, locale)}
        </Text>
      )}
      <View
        style={[
          styles.bubble,
          message.mine
            ? { alignSelf: "flex-end", backgroundColor: colors.primary }
            : {
                alignSelf: "flex-start",
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: StyleSheet.hairlineWidth,
              },
        ]}
      >
        {message.product && <ProductLine product={message.product} />}
        {message.card ? (
          <TeamCardView card={message.card} />
        ) : (
          <Text selectable tone={tone} size={16}>
            {message.text}
          </Text>
        )}
        <View style={styles.meta}>
          <Text size={11} style={{ color: faint }}>
            {chatTime(message.createdAt, locale)}
          </Text>
          {message.mine && (
            <View
              accessible
              accessibilityLabel={read ? t.read : t.sent}
              style={{ flexDirection: "row" }}
            >
              <Icon name="check" size={14} color={faint} />
              {read && (
                <View style={{ marginStart: -9 }}>
                  <Icon name="check" size={14} color={faint} />
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    borderRadius: 18,
    gap: 6,
    maxWidth: "84%",
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  date: { paddingVertical: 10, textAlign: "center" },
  error: { paddingHorizontal: 16, paddingVertical: 8 },
  meta: {
    alignItems: "center",
    alignSelf: "flex-end",
    flexDirection: "row",
    gap: 4,
  },
  round: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  title: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    gap: 10,
    maxWidth: 240,
    minHeight: 44,
    paddingEnd: 8,
  },
});
