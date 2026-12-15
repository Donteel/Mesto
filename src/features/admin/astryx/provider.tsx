"use client";

import "./admin.css";
import type { Locale } from "@/i18n/config";
import { MestoAstryx } from "@/components/astryx/provider";

/** Astryx for the whole admin area. */
export function AdminAstryx({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  return <MestoAstryx locale={locale}>{children}</MestoAstryx>;
}
