import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isLocale } from "@/i18n/config";
import { AuthForm } from "./form";
import { authMessages } from "./messages";
import { requireUser } from "./session";
import type { AuthMode } from "./schema";
import { authDestination } from "./redirect";
import { GoogleSignIn } from "./google-button";
import { googleClientId, googleSignInEnabled } from "./providers";
import { ConsentScope } from "@/features/consent/fields";

export async function AuthPage({
  mode,
  params,
  searchParams,
}: {
  mode: AuthMode;
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string; intent?: string; next?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (mode === "reset") await requireUser(locale);
  const t = authMessages[locale];
  const { notice, intent, next } = await searchParams;
  const returnTo =
    next && authDestination(next, locale) !== `/${locale}`
      ? authDestination(next, locale)
      : undefined;
  const specialist =
    intent === "specialist" && (mode === "register" || mode === "login");
  // A signed-in visitor never sees the sign-in or sign-up form again
  // (for example from the footer link): send them where they meant to go.
  if (specialist || returnTo || mode === "login" || mode === "register") {
    const client = await createClient();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (user && !user.is_anonymous)
      redirect(
        returnTo ??
          (specialist
            ? `/${locale}/dashboard/profile`
            : `/${locale}/dashboard`),
      );
  }
  const google =
    googleSignInEnabled() && (mode === "login" || mode === "register");
  const forms = (
    <>
      {google && (
        <GoogleSignIn
          locale={locale}
          specialist={specialist}
          returnTo={returnTo}
          clientId={googleClientId()}
        />
      )}
      <AuthForm
        mode={mode}
        locale={locale}
        specialist={specialist}
        returnTo={returnTo}
      />
    </>
  );
  const body = (
    <>
      {specialist && notice !== "check-email" && (
        <p className="mb-6 text-sm text-foreground/70">
          {locale === "ru"
            ? google
              ? "Создайте бесплатный профиль специалиста. Через Google редактор откроется сразу, по почте — после подтверждения письма."
              : "Создайте бесплатный профиль специалиста. После подтверждения почты откроется редактор."
            : google
              ? "צרו פרופיל מקצועי בחינם. עם Google העורך ייפתח מיד, ובאימייל — לאחר אישור ההודעה."
              : "צרו פרופיל מקצועי בחינם. לאחר אימות האימייל ייפתח העורך."}
        </p>
      )}
      {returnTo?.includes("/messages") && (
        <p className="mb-6 text-sm text-foreground/70">
          {locale === "ru"
            ? "Войдите или создайте аккаунт, чтобы написать мастеру. После входа вы вернётесь к переписке."
            : "היכנסו או צרו חשבון כדי לכתוב לאיש המקצוע. לאחר הכניסה תחזרו לשיחה."}
        </p>
      )}
      {notice === "invalid-link" && (
        <p role="alert" className="mb-6 text-sm text-danger">
          {t.invalidLink}
        </p>
      )}
      {notice === "check-email" && mode === "login" && (
        <div
          role="status"
          className="mb-6 rounded-md bg-primary/10 p-4 text-sm"
        >
          <p className="font-medium">{t.checkEmailTitle}</p>
          <p className="mt-1">{t.checkEmail}</p>
        </div>
      )}
      {notice === "password-updated" && (
        <p role="status" className="mb-6 text-sm text-primary">
          {t.passwordUpdated}
        </p>
      )}
      {notice === "account-deleted" && (
        <p role="status" className="mb-6 text-sm text-primary">
          {t.accountDeleted}
        </p>
      )}
      {notice === "session-unavailable" && (
        <p role="status" className="mb-6 text-sm text-foreground/70">
          {t.sessionUnavailable}
        </p>
      )}
      {notice === "provider-unavailable" && (
        <p role="alert" className="mb-6 text-sm text-danger">
          {t.providerUnavailable}
        </p>
      )}
      {forms}
    </>
  );
  return (
    <>
      <h1 className="mb-7 text-2xl font-semibold">{t[mode]}</h1>
      {mode === "register" ? (
        <ConsentScope locale={locale}>{body}</ConsentScope>
      ) : (
        body
      )}
    </>
  );
}
