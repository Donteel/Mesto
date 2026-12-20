import type { Metadata } from "next";
import { AuthPage } from "@/features/auth/page";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === "he" ? "כניסה · Mesto" : "Вход · Mesto" };
}

export default function Page(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  return <AuthPage mode="login" {...props} />;
}
