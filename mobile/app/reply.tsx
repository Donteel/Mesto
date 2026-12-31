import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { reviewMessages } from "@/features/reviews/messages";
import { REPLY_MAX } from "@/features/reviews/schema";
import { useApp, useSite } from "~/app-state";
import { useLeaveGuard } from "~/ask";
import { FormScreen } from "~/form-screen";
import { reviewError } from "~/review-error";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { toast } from "~/toast";
import { Button, Card, Field } from "~/ui";

/** A master answers a review. */
export default function Reply() {
  const router = useRouter();
  const queries = useQueryClient();
  const { client } = useSite();
  const { locale } = useApp();
  const t = reviewMessages[locale];
  const { id, text = "" } = useLocalSearchParams<{
    id: string;
    text?: string;
  }>();
  const [body, setBody] = useState(text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useLeaveGuard(body !== text && !busy);
  async function send() {
    setBusy(true);
    setError("");
    const result = await client.rpc("save_review_reply", {
      target_review: id,
      reply_body: body.trim(),
    });
    if (result.error) {
      setBusy(false);
      return setError(t.errors[reviewError(result.error.code)]);
    }
    await queries.invalidateQueries({ queryKey: ["master"] });
    toast(strings[locale].saved);
    router.back();
  }
  return (
    <FormScreen>
      <Stack.Screen options={{ title: text ? t.editReply : t.reply }} />
      <Card style={{ gap: 18 }}>
        <Field
          label={t.replyText}
          value={body}
          onChangeText={setBody}
          multiline
          autoFocus
          maxLength={REPLY_MAX}
          error={error}
          testID="reply-body"
        />
        <Button
          title={t.save}
          busy={busy}
          disabled={!body.trim()}
          onPress={() => void send()}
          testID="reply-send"
        />
      </Card>
    </FormScreen>
  );
}
