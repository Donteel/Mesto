import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { reviewMessages } from "@/features/reviews/messages";
import {
  REVIEW_MAX,
  REVIEW_MIN,
  type ReviewPage,
} from "@/features/reviews/schema";
import { useApp, useSite } from "~/app-state";
import { useLeaveGuard } from "~/ask";
import { DateField } from "~/date-field";
import { useMaster } from "~/data";
import { FormScreen } from "~/form-screen";
import { useStarColor } from "~/master-card";
import { reviewError } from "~/review-error";
import { Stack } from "~/stack";
import { mix, useTheme } from "~/theme";
import { toast } from "~/toast";
import { Button, Card, Field, Icon, Loading, Offline, Tap, Text } from "~/ui";

export default function Review() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { locale, session } = useApp();
  const master = useMaster(slug);
  const t = reviewMessages[locale];
  const page = master.data?.reviews;
  const screen = (
    <Stack.Screen options={{ title: page?.own ? t.editTitle : t.writeTitle }} />
  );
  if (!session) return screen;
  if (!page)
    return (
      <>
        {screen}
        {master.isPending ? (
          <Loading />
        ) : (
          <Offline onRetry={() => void master.refetch()} />
        )}
      </>
    );
  return (
    <>
      {screen}
      <Form slug={master.data!.slug} page={page} />
    </>
  );
}

function Form({ slug, page }: { slug: string; page: ReviewPage }) {
  const router = useRouter();
  const queries = useQueryClient();
  const { client } = useSite();
  const { colors } = useTheme();
  const star = useStarColor();
  const { locale } = useApp();
  const t = reviewMessages[locale];
  const [first] = useState({
    stars: page.own?.rating ?? 0,
    body: page.own?.body ?? "",
    date: page.own?.service_date ?? "",
  });
  const [stars, setStars] = useState(first.stars);
  const [body, setBody] = useState(first.body);
  const [date, setDate] = useState(first.date);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changed =
    stars !== first.stars || body !== first.body || date !== first.date;
  useLeaveGuard(changed && !busy);

  async function send() {
    const text = body.trim();
    if (!stars) return setError(t.errors.stars);
    if (text && text.length < REVIEW_MIN) return setError(t.errors.short);
    setError("");
    setBusy(true);
    const result = await client.rpc("save_review", {
      target_slug: slug,
      stars,
      review_body: text,
      served_on: date || undefined,
    });
    if (result.error) {
      setBusy(false);
      return setError(t.errors[reviewError(result.error.code)]);
    }
    await queries.invalidateQueries({ queryKey: ["master"] });
    void queries.invalidateQueries({ queryKey: ["catalog"] });
    toast(page.own ? t.saved : t.published);
    router.back();
  }
  return (
    <FormScreen>
      <Card style={{ gap: 18 }}>
        {page.name && <Text weight="semibold">{page.name}</Text>}
        <View style={{ alignItems: "center", gap: 4 }}>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t.stars}
            style={{ flexDirection: "row" }}
          >
            {t.starNames.map((name, index) => {
              const color =
                index < stars
                  ? star
                  : mix(colors.foreground, colors.surface, 0.18);
              return (
                <Tap
                  key={name}
                  accessibilityRole="radio"
                  accessibilityLabel={`${index + 1} · ${name}`}
                  accessibilityState={{ checked: stars === index + 1 }}
                  onPress={() => setStars(index + 1)}
                  testID={`star-${index + 1}`}
                  style={{ padding: 6 }}
                >
                  <Icon name="star" size={38} color={color} fill={color} />
                </Tap>
              );
            })}
          </View>
          <Text size={14} tone="soft">
            {stars ? t.starNames[stars - 1] : " "}
          </Text>
        </View>
        <Field
          label={t.text}
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={REVIEW_MAX}
          testID="review-body"
        />
        <DateField label={t.date} value={date} onChange={setDate} />
        {error !== "" && <Text tone="danger">{error}</Text>}
        <Button
          title={page.own ? t.save : t.publish}
          busy={busy}
          onPress={() => void send()}
          testID="review-send"
        />
      </Card>
    </FormScreen>
  );
}
