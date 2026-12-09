import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { signOut } from "@/features/auth/actions";
import { authDestination } from "@/features/auth/redirect";
import { ConsentForm } from "@/features/consent/form";
import { consentMessages } from "@/features/consent/messages";
import { readMarketingConsent } from "@/features/consent/server";

// Signed-in accounts without consent to the current terms land here once.
export default async function ConsentPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client, user } = await requireUser(locale);
  const { next } = await searchParams;
  const t = consentMessages[locale];
  const marketing = await readMarketingConsent(client, user.id);
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">{t.title}</h1>
      <p className="mb-6 text-sm leading-relaxed text-foreground/70">
        {t.intro}
      </p>
      <ConsentForm
        locale={locale}
        next={authDestination(next ?? null, locale)}
        marketing={marketing}
      />
      <form action={signOut.bind(null, locale)} className="mt-6">
        <button type="submit" className="text-sm underline underline-offset-4">
          {t.signOut}
        </button>
      </form>
    </>
  );
}
