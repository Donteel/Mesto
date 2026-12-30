import { useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import {
  prepareChatAttempt,
  type ChatAttempt,
} from "@/features/messages/attempt";
import { chatMessages } from "@/features/messages/messages";
import { startMessageSchema } from "@/features/messages/schema";
import { useApp, useSite } from "~/app-state";
import { chatError } from "~/chat";
import { Composer } from "~/composer";
import { useAccount, useMaster } from "~/data";
import { publicImagePath } from "~/master-card";
import { ProductLine } from "~/product-line";
import { strings } from "~/strings";
import { Avatar, Field, Loading, Notice, Offline, Text } from "~/ui";

export default function NewChat() {
  const { to = "", product: productId } = useLocalSearchParams<{
    to?: string;
    product?: string;
  }>();
  const router = useRouter();
  const queries = useQueryClient();
  const header = useHeaderHeight();
  const { locale, session } = useApp();
  const { client } = useSite();
  const t = chatMessages[locale];
  const master = useMaster(to);
  const account = useAccount();
  const [typedName, setTypedName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<ChatAttempt | null>(null);

  if (!session)
    return (
      <Notice
        title={strings[locale].guestTitle}
        action={strings[locale].toLogin}
        onAction={() =>
          router.replace({
            pathname: "/login",
            params: { to, ...(productId ? { product: productId } : {}) },
          })
        }
      />
    );
  if (master.isPending || account.isPending) return <Loading />;
  if (master.isError || account.isError)
    return (
      <Offline
        onRetry={() => {
          void master.refetch();
          void account.refetch();
        }}
      />
    );
  if (!master.data) return <Notice title={t.missing} />;
  const { slug, display_name, avatar_asset_id, products } = master.data;
  const me = account.data;
  if (me.page?.slug === slug) return <Notice title={t.self} />;
  const product = products.find((item) => item.id === productId);
  // A master writes under the name of the page, a client under the account's.
  const known = (me.page?.slug && me.page.name) || me.name;

  async function send() {
    if (busy) return;
    const name = known || typedName;
    attempt.current = prepareChatAttempt(
      attempt.current,
      { text: text.trim(), productId: product?.id, name },
      randomUUID(),
    );
    const parsed = startMessageSchema.safeParse({
      profile: slug,
      name,
      text,
      nonce: attempt.current.nonce,
      ...(product ? { productId: product.id } : {}),
    });
    if (!parsed.success) return setError(t.invalid);
    setBusy(true);
    setError("");
    const { data, error: refused } = await client.rpc("start_chat", {
      profile_slug: slug,
      customer_name: parsed.data.name,
      message_body: parsed.data.text,
      request_nonce: parsed.data.nonce,
      ...(product ? { target_product: product.id } : {}),
    });
    if (refused) {
      setBusy(false);
      setError(chatError(refused.code, locale));
      return;
    }
    // The next chat then does not ask for the name again.
    if (!known) {
      await client.rpc("save_account_identity", {
        expected_revision: me.revision,
        new_display_name: parsed.data.name,
      });
      void queries.invalidateQueries({ queryKey: ["account"] });
    }
    void queries.invalidateQueries({ queryKey: ["chat"] });
    router.replace(`/messages/${data}`);
  }
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={header}
      style={{ flex: 1 }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 20, padding: 16 }}
      >
        <View style={{ alignItems: "center", flexDirection: "row", gap: 12 }}>
          <Avatar
            name={display_name}
            path={avatar_asset_id && publicImagePath(avatar_asset_id)}
            size={52}
          />
          <Text size={18} weight="semibold" style={{ flex: 1 }}>
            {display_name}
          </Text>
        </View>
        {product && <ProductLine product={product} />}
        {!known && (
          <Field
            label={t.name}
            value={typedName}
            onChangeText={setTypedName}
            maxLength={80}
            autoComplete="name"
            testID="name"
          />
        )}
        {error !== "" && <Text tone="danger">{error}</Text>}
      </ScrollView>
      <Composer
        text={text}
        onChange={setText}
        onSend={() => void send()}
        busy={busy}
      />
    </KeyboardAvoidingView>
  );
}
