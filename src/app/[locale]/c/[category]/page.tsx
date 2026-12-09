import type { Metadata } from "next";
import { LocalPage, localPageMetadata } from "@/features/local-pages/route";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string; category: string }> };

// "<Category> in Israel": every master of the category, links to places.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category } = await params;
  return localPageMetadata(locale, category);
}

export default async function CategoryPage({ params }: Props) {
  const { locale, category } = await params;
  return <LocalPage locale={locale} category={category} />;
}
