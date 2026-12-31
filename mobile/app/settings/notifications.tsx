import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { consentMessages } from "@/features/consent/messages";
import { botUsername } from "@/features/telegram/notices";
import { useApp, useSite } from "~/app-state";
import { useAccount } from "~/data";
import { FormScreen } from "~/form-screen";
import { openLink } from "~/links";
import { ListCard, SectionTitle, SwitchRow } from "~/parts";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { telegramMessages } from "~/telegram-messages";
import { toast } from "~/toast";
import { Button, Card, Loading, Offline, Text } from "~/ui";

export default function Notifications() {
  const queries = useQueryClient();
  const { client, config } = useSite();
  const { locale, session } = useApp();
  const master = Boolean(useAccount().data?.page);
  const t = strings[locale];
  const words = telegramMessages[locale];
  const consent = consentMessages[locale];
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const key = ["account", session?.user.id, "notices"];
  const state = useQuery({
    queryKey: key,
    enabled: Boolean(session),
    queryFn: async () => {
      const [linked, questions, news] = await Promise.all([
        client.rpc("telegram_link_status"),
        client.rpc("telegram_question_notices"),
        client
          .from("user_consents")
          .select("granted")
          .eq("user_id", session!.user.id)
          .eq("kind", "marketing")
          .order("id", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      const error = linked.error ?? questions.error ?? news.error;
      if (error) throw new Error(error.code);
      return {
        linked: linked.data === true,
        questions: questions.data === true,
        news: news.data?.granted === true,
      };
    },
  });
  const linked = state.data?.linked ?? false;
  // The connection is made in Telegram: look again on the way back.
  const { refetch } = state;
  useEffect(() => {
    const listener = AppState.addEventListener("change", (next) => {
      if (next === "active") void refetch();
    });
    return () => listener.remove();
  }, [refetch]);

  /** Shows what the server really keeps, whatever the answer was. */
  async function change(
    run: () => PromiseLike<{ error: unknown }>,
    done: string,
  ) {
    setBusy(true);
    const { error } = await run();
    await queries.invalidateQueries({ queryKey: key });
    setBusy(false);
    toast(error ? t.failed : done, Boolean(error));
  }
  async function connect() {
    setBusy(true);
    const token = await client.rpc("create_telegram_link_token");
    setBusy(false);
    if (token.error || !token.data) return toast(t.failed, true);
    setWaiting(true);
    openLink(`https://t.me/${botUsername({})}?start=${token.data}`);
  }
  if (!session) return null;
  if (!state.data)
    return state.isPending ? (
      <Loading />
    ) : (
      <Offline onRetry={() => void refetch()} />
    );
  return (
    <FormScreen>
      <Stack.Screen options={{ title: t.notifications }} />
      <SectionTitle title={words.title} />
      <Card style={{ gap: 14 }}>
        {linked ? (
          <>
            <Text>{words.connected}</Text>
            <Button
              kind="outline"
              title={words.disconnect}
              busy={busy}
              onPress={() => {
                setWaiting(false);
                void change(() => client.rpc("unlink_telegram"), t.saved);
              }}
            />
          </>
        ) : (
          <>
            <Button
              title={words.connect}
              busy={busy}
              onPress={() => void connect()}
              testID="telegram-connect"
            />
            {waiting && <Text>{t.telegramHint}</Text>}
          </>
        )}
      </Card>
      {linked && master && (
        <ListCard>
          {[
            <SwitchRow
              key="questions"
              title={words.questions}
              value={state.data.questions}
              disabled={busy}
              onChange={(enabled) =>
                void change(
                  () =>
                    client.rpc("set_telegram_question_notices", { enabled }),
                  t.saved,
                )
              }
            />,
          ]}
        </ListCard>
      )}
      <SectionTitle title={consent.newsletterTitle} />
      <ListCard>
        {[
          <SwitchRow
            key="news"
            title={consent.newsletterOn}
            value={state.data.news}
            disabled={busy}
            testID="newsletter"
            onChange={(granted) =>
              void change(
                () =>
                  client.rpc("set_marketing_consent", {
                    granted,
                    version: config.consentVersion,
                    lang: locale,
                  }),
                granted ? consent.newsletterSaved : consent.newsletterOff,
              )
            }
          />,
        ]}
      </ListCard>
      <Text size={13} tone="soft">
        {consent.newsletterHint}
      </Text>
    </FormScreen>
  );
}
