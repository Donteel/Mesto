"use client";

import { useParams } from "next/navigation";
import { dictionaries } from "@/i18n/dictionaries";

export default function PageLoading() {
  const { locale } = useParams();
  return (
    <div role="status" aria-busy="true" className="py-20">
      <p>{dictionaries[locale === "he" ? "he" : "ru"].loading}</p>
      <div className="mt-6 h-28 animate-pulse rounded-2xl bg-border motion-reduce:animate-none" />
    </div>
  );
}
