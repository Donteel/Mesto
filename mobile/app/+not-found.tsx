import { useRouter } from "expo-router";
import { useApp } from "~/app-state";
import { strings } from "~/strings";
import { Notice } from "~/ui";

export default function NotFound() {
  const router = useRouter();
  const t = strings[useApp().locale];
  return (
    <Notice
      title={t.notFound}
      action={t.search}
      onAction={() => router.replace("/")}
    />
  );
}
