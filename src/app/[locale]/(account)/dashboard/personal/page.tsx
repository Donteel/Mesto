import { notFound, permanentRedirect } from "next/navigation";
import { isLocale } from "@/i18n/config";

// Account settings (email, newsletter, deletion) moved to the site settings
// page; a client's name and photo live in the cabinet. Old links still work.
export default async function PersonalData({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  permanentRedirect(
    `/${locale}/settings?${new URLSearchParams({ next: `/${locale}/dashboard` })}#account`,
  );
}
