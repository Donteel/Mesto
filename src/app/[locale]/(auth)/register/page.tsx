import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthPage } from "@/features/auth/page";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
};

// Registration links are shared with specialists, so the preview invites them
// to create a profile. The page itself stays out of search (auth layout).
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const origin = siteOrigin();
  const base = publicMetadata(
    origin,
    locale,
    "/register",
    locale === "ru"
      ? "Создайте страницу своих услуг бесплатно | Mesto"
      : "צרו עמוד לשירותים שלכם בחינם | Mesto",
    locale === "ru"
      ? "Работы, цены и контакты на одной странице. Делитесь ссылкой с клиентами в Израиле."
      : "עבודות, מחירים ופרטי קשר בעמוד אחד. שתפו את הקישור עם לקוחות בישראל.",
  );
  const image = `${origin}/og/join-${locale}.jpg`;
  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: "Mesto",
        },
      ],
    },
    twitter: { ...base.twitter, images: [image] },
  };
}

export default function Page(props: Props) {
  return <AuthPage mode="register" {...props} />;
}
