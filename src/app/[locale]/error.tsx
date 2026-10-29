"use client";

import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { dictionaries } from "@/i18n/dictionaries";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams();
  const t = dictionaries[params.locale === "he" ? "he" : "ru"];
  return (
    <section role="alert" className="py-20">
      <h1 className="mb-6 text-2xl font-semibold">{t.error}</h1>
      <Button onClick={reset}>{t.retry}</Button>
    </section>
  );
}
