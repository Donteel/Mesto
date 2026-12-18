"use client";

import { useActionState, useRef, useState } from "react";
import { googleEvent, track } from "@/features/analytics/client";
import { z } from "zod";
import { useTabDraft } from "@/components/forms/use-tab-draft";
import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { startNavigationProgress } from "@/components/layout/navigation-progress";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import type { Locale } from "@/i18n/config";
import { submitAuth } from "./actions";
import type { AuthMode, AuthState } from "./schema";
import { authMessages } from "./messages";
import { ConsentInputs, useConsentChoice } from "@/features/consent/fields";

const emailDraftSchema = z.string().max(254);

export function AuthForm({
  mode,
  locale,
  specialist = false,
  returnTo,
}: {
  mode: AuthMode;
  locale: Locale;
  specialist?: boolean;
  returnTo?: string;
}) {
  const t = authMessages[locale];
  const router = useRouter();
  const consent = useConsentChoice();
  const started = useRef(false);
  const emailDraft = useTabDraft("mesto:auth-email", "", emailDraftSchema);
  // Passwords survive a failed submission, but never enter browser storage.
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [state, action, pending] = useActionState(
    async (previous: AuthState, data: FormData): Promise<AuthState> => {
      try {
        const result = await submitAuth(mode, locale, previous, data);
        if (result.status === "emailSent") {
          setPassword("");
          setConfirmation("");
          if (mode === "register") {
            googleEvent("sign_up", {
              method: "email",
              user_type: specialist ? "specialist" : "client",
              locale,
            });
            // The account waits for email confirmation, so continue on the
            // login page with a notice instead of staying on the filled form.
            const query = new URLSearchParams({ notice: "check-email" });
            if (returnTo) query.set("next", returnTo);
            else if (specialist) query.set("intent", "specialist");
            startNavigationProgress();
            router.replace(`/${locale}/login?${query}`);
          }
        }
        return result;
      } catch (error) {
        unstable_rethrow(error);
        return { status: "error", error: "unavailable" };
      }
    },
    { status: "idle" } satisfies AuthState,
  );
  const fieldClass =
    "mt-2 h-11 w-full rounded-md border border-border bg-surface px-3 focus-visible:outline-2 focus-visible:outline-primary";
  return (
    <>
      <form
        action={action}
        className="auth-form space-y-5"
        onSubmit={(event) => {
          // Registration waits for the terms box above the form.
          if (consent && !consent.check()) event.preventDefault();
        }}
        onInput={() => {
          if (mode === "register" && !started.current) {
            started.current = true;
            track({ event: "registration_started", locale });
          }
        }}
      >
        {specialist && <input type="hidden" name="intent" value="specialist" />}
        {returnTo && <input type="hidden" name="next" value={returnTo} />}
        <ConsentInputs />
        {mode !== "reset" && (
          <div>
            <label htmlFor="email" className="font-medium">
              {t.email}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              dir="ltr"
              required
              maxLength={254}
              value={emailDraft.value}
              onChange={(event) => emailDraft.setValue(event.target.value)}
              className={fieldClass}
              aria-invalid={Boolean(state.fields?.email)}
              aria-describedby={state.fields?.email ? "email-error" : undefined}
            />
            {state.fields?.email && (
              <p id="email-error" className="mt-2 text-sm text-danger">
                {t.emailInvalid}
              </p>
            )}
          </div>
        )}
        {mode !== "forgot" && (
          <div>
            <label htmlFor="password" className="font-medium">
              {t.password}
            </label>
            <PasswordInput
              id="password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              showLabel={t.showPassword}
              hideLabel={t.hidePassword}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              minLength={mode === "login" ? 1 : 10}
              maxLength={mode === "login" ? 256 : 72}
              className={fieldClass}
              aria-invalid={Boolean(state.fields?.password)}
              aria-describedby="password-hint"
            />
            <p
              id="password-hint"
              className={`mt-2 text-sm ${state.fields?.password ? "text-danger" : "text-foreground/70"}`}
            >
              {state.fields?.password
                ? t.passwordInvalid
                : mode === "login"
                  ? ""
                  : t.passwordHint}
            </p>
          </div>
        )}
        {mode === "reset" && (
          <div>
            <label htmlFor="confirmPassword" className="font-medium">
              {t.confirmPassword}
            </label>
            <PasswordInput
              id="confirmPassword"
              name="confirmPassword"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              showLabel={t.showConfirmation}
              hideLabel={t.hideConfirmation}
              autoComplete="new-password"
              required
              maxLength={72}
              className={fieldClass}
              aria-invalid={Boolean(state.fields?.confirmPassword)}
              aria-describedby={
                state.fields?.confirmPassword ? "confirm-error" : undefined
              }
            />
            {state.fields?.confirmPassword && (
              <p id="confirm-error" className="mt-2 text-sm text-danger">
                {t.mismatch}
              </p>
            )}
          </div>
        )}
        <div aria-live="polite" role="status">
          {state.status === "emailSent" && (
            <p className="rounded-md bg-primary/10 p-4 text-sm">
              {t.emailSent}
            </p>
          )}
          {state.status === "error" && state.error && (
            <p className="text-sm text-danger">{t[state.error]}</p>
          )}
        </div>
        <Button className="w-full" disabled={pending} type="submit">
          {pending ? t.pending : t.submit}
        </Button>
      </form>
      <nav
        className="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-sm"
        aria-label={t.account}
      >
        {(["login", "register", "forgot"] as const)
          .filter((item) => item !== mode)
          .map((item) => (
            <Link
              key={item}
              href={`/${locale}/${item === "forgot" ? "forgot-password" : item}${returnTo ? `?next=${encodeURIComponent(returnTo)}` : specialist && item !== "forgot" ? "?intent=specialist" : ""}`}
              className="underline underline-offset-4"
            >
              {t[item]}
            </Link>
          ))}
      </nav>
    </>
  );
}
