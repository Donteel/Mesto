import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { reviewMessages } from "@/features/reviews/messages";
import { REVIEW_REASONS, type ReviewReason } from "@/features/reviews/schema";
import { useApp, useSite } from "~/app-state";
import { FormScreen } from "~/form-screen";
import { reviewError } from "~/review-error";
import { Stack } from "~/stack";
import { toast } from "~/toast";
import { Button, Card, Chip, Field, Text } from "~/ui";

/** A complaint about a review, read by the Mesto team. */
export default function Report() {
  const router = useRouter();
  const { client } = useSite();
  const { locale } = useApp();
  const t = reviewMessages[locale];
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reason, setReason] = useState<ReviewReason | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send() {
    setBusy(true);
    setError("");
    const result = await client.rpc("report_review", {
      target_review: id,
      report_reason: reason!,
      report_note: note.trim(),
    });
    if (result.error) {
      setBusy(false);
      return setError(t.errors[reviewError(result.error.code)]);
    }
    toast(t.reportDone);
    router.back();
  }
  return (
    <FormScreen>
      <Stack.Screen options={{ title: t.reportTitle }} />
      <Card style={{ gap: 18 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {REVIEW_REASONS.map((item) => (
            <Chip
              key={item}
              framed
              title={t.reportReasons[item]}
              selected={item === reason}
              onPress={() => setReason(item)}
            />
          ))}
        </View>
        <Field
          label={t.reportNote}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
        />
        {error !== "" && <Text tone="danger">{error}</Text>}
        <Button
          title={t.reportSend}
          busy={busy}
          disabled={!reason}
          onPress={() => void send()}
        />
      </Card>
    </FormScreen>
  );
}
