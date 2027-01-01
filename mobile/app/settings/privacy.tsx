import { useRouter } from "expo-router";
import { legalLabels } from "@/features/legal/content";
import { useApp } from "~/app-state";
import { useAccount, useThreads } from "~/data";
import { FormScreen } from "~/form-screen";
import { ListCard, Row, SectionTitle } from "~/parts";
import { Stack } from "~/stack";
import { strings } from "~/strings";

export default function Privacy() {
  const router = useRouter();
  const { locale } = useApp();
  const page = useAccount().data?.page;
  const t = strings[locale];
  const blocked = (useThreads().data?.pages ?? [])
    .flatMap((part) => part.threads)
    .filter((thread) => thread.blocked_by_me);
  return (
    <FormScreen>
      <Stack.Screen options={{ title: t.privacyTitle }} />
      <ListCard>
        {[
          page && (
            <Row
              key="visibility"
              icon="eye"
              title={t.pageVisibility}
              note={page.slug ? t.visible : t.hidden}
              onPress={() => router.push("/page")}
            />
          ),
          <Row
            key="data"
            icon="document"
            title={legalLabels[locale].privacy}
            onPress={() => router.push("/legal/privacy")}
          />,
          <Row
            key="delete"
            icon="trash"
            danger
            title={t.deleteAccount}
            onPress={() => router.push("/settings/delete")}
          />,
        ]}
      </ListCard>
      {blocked.length > 0 && (
        <>
          <SectionTitle title={t.blocked} />
          <ListCard>
            {blocked.map((thread) => (
              <Row
                key={thread.id}
                icon="block"
                title={thread.label}
                onPress={() =>
                  router.push({
                    pathname: "/messages/[id]",
                    params: { id: thread.id },
                  })
                }
              />
            ))}
          </ListCard>
        </>
      )}
    </FormScreen>
  );
}
