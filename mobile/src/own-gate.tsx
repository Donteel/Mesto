import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { useOwnPage, type OwnPage } from "./own-page";
import { useApp } from "./app-state";
import { strings } from "./strings";
import { Loading, Notice, Offline } from "./ui";

/** Waits for the owner's page before a screen that changes it. */
export function OwnGate({
  children,
}: {
  children: (own: OwnPage) => ReactNode;
}) {
  const router = useRouter();
  const t = strings[useApp().locale];
  const own = useOwnPage();
  if (own.data) return children(own.data);
  if (own.isError) return <Offline onRetry={() => void own.refetch()} />;
  if (own.data === null)
    return (
      <Notice
        title={t.myPage}
        action={t.createPage}
        onAction={() => router.replace("/page/create")}
      />
    );
  return <Loading />;
}
