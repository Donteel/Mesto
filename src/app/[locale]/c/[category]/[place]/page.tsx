import type { Metadata } from "next";
import { LocalPage, localPageMetadata } from "@/features/local-pages/route";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ locale: string; category: string; place: string }>;
};

// "<Category> — <city or zone>": exists only where a master named the place.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category, place } = await params;
  return localPageMetadata(locale, category, place);
}

export default async function CategoryPlacePage({ params }: Props) {
  const { locale, category, place } = await params;
  return <LocalPage locale={locale} category={category} place={place} />;
}
