"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { Locale } from "@/i18n/config";
import { continueWithGoogle, signInWithGoogleToken } from "./actions";
import { authMessages } from "./messages";
import { ConsentInputs, useConsentChoice } from "@/features/consent/fields";

function Submit({ locale }: { locale: Locale }) {
  const { pending } = useFormStatus();
  const t = authMessages[locale];
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center justify-center gap-3 rounded-md border border-border bg-surface px-4 font-medium transition-colors hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60"
    >
      <GoogleMark />
      <span>{pending ? t.googlePending : t.google}</span>
    </button>
  );
}

/** One tap for new and returning users: Google confirms the email itself. */
export function GoogleSignIn({
  locale,
  specialist,
  returnTo,
  clientId,
}: {
  locale: Locale;
  specialist: boolean;
  returnTo?: string;
  clientId?: string;
}) {
  const t = authMessages[locale];
  const consent = useConsentChoice();
  // With a client ID Google's own popup runs on our domain, so the account
  // chooser names Mesto instead of the Supabase project address. If Google's
  // script cannot load, the redirect button below still works.
  const [popup, setPopup] = useState<"loading" | "ready" | "off">(
    clientId ? "loading" : "off",
  );
  const [failed, setFailed] = useState(false);
  return (
    <div className="mb-6">
      {failed && (
        <p role="alert" className="mb-4 text-sm text-danger">
          {t.providerUnavailable}
        </p>
      )}
      {clientId && popup !== "off" && (
        <div className="relative">
          <GooglePopupButton
            clientId={clientId}
            locale={locale}
            specialist={specialist}
            returnTo={returnTo}
            signup={consent != null}
            consent={
              consent?.terms ? { marketing: consent.marketing } : undefined
            }
            onStatus={setPopup}
            onFailed={setFailed}
          />
          {consent && !consent.terms && (
            // Google's button is an iframe we cannot intercept: until the
            // terms are ticked, a cover points at the checkbox instead.
            <button
              type="button"
              aria-label={t.google}
              className="absolute inset-0 cursor-pointer"
              onClick={() => consent.check()}
            />
          )}
        </div>
      )}
      {popup === "off" && (
        <form
          action={continueWithGoogle.bind(null, locale)}
          onSubmit={(event) => {
            if (consent && !consent.check()) event.preventDefault();
          }}
        >
          <ConsentInputs />
          {specialist && (
            <input type="hidden" name="intent" value="specialist" />
          )}
          {returnTo && <input type="hidden" name="next" value={returnTo} />}
          <Submit locale={locale} />
        </form>
      )}
      <div
        className="mt-6 flex items-center gap-3 text-sm text-foreground/60"
        aria-hidden="true"
      >
        <span className="h-px flex-1 bg-border" />
        <span>{t.orEmail}</span>
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

type GoogleId = {
  initialize(options: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    nonce: string;
    ux_mode: "popup";
    auto_select: boolean;
    itp_support: boolean;
    use_fedcm_for_button: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: Record<string, string | number>,
  ): void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

const GSI_SRC = "https://accounts.google.com/gsi/client";

function loadGoogleScript(locale: Locale) {
  return new Promise<GoogleId>((resolve, reject) => {
    const ready = () => {
      const id = window.google?.accounts?.id;
      if (id) resolve(id);
      else reject(new Error("unavailable"));
    };
    if (window.google?.accounts?.id) return ready();
    let script = document.querySelector<HTMLScriptElement>(
      `script[src^="${GSI_SRC}"]`,
    );
    if (!script) {
      script = document.createElement("script");
      script.src = `${GSI_SRC}?hl=${locale === "he" ? "iw" : "ru"}`;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", ready, { once: true });
    script.addEventListener("error", () => reject(new Error("blocked")), {
      once: true,
    });
  });
}

/** Raw nonce for Supabase, SHA-256 hex of it for Google's ID token. */
async function makeNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(raw),
  );
  const hashed = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return { raw, hashed };
}

function GooglePopupButton({
  clientId,
  locale,
  specialist,
  returnTo,
  signup,
  consent,
  onStatus,
  onFailed,
}: {
  clientId: string;
  locale: Locale;
  specialist: boolean;
  returnTo?: string;
  /** Register page: Google's button says "sign up" instead of "continue". */
  signup: boolean;
  /** Register page with terms ticked; undefined on login or unticked. */
  consent?: { marketing: boolean };
  // State setters from the parent: stable between renders.
  onStatus: (status: "ready" | "off") => void;
  onFailed: (failed: boolean) => void;
}) {
  const t = authMessages[locale];
  const slot = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false);
  // Read at sign-in time: ticking boxes must not re-render Google's button.
  const consentRef = useRef(consent);
  useEffect(() => {
    consentRef.current = consent;
  }, [consent]);

  useEffect(() => {
    let cancelled = false;
    // A blocked or very slow Google script falls back to the redirect button.
    const timeout = window.setTimeout(() => {
      if (!cancelled && !slot.current?.childElementCount) onStatus("off");
    }, 8000);
    (async () => {
      try {
        const [id, nonce] = await Promise.all([
          loadGoogleScript(locale),
          makeNonce(),
        ]);
        if (cancelled || !slot.current) return;
        id.initialize({
          client_id: clientId,
          nonce: nonce.hashed,
          ux_mode: "popup",
          auto_select: false,
          itp_support: true,
          use_fedcm_for_button: true,
          callback: async ({ credential }) => {
            if (!credential) return;
            setPending(true);
            onFailed(false);
            const next = await signInWithGoogleToken(locale, {
              credential,
              nonce: nonce.raw,
              specialist,
              next: returnTo,
              consent: consentRef.current,
            }).catch(() => null);
            if (next) {
              window.location.assign(next);
            } else {
              setPending(false);
              onFailed(true);
            }
          },
        });
        const width = Math.round(
          Math.min(400, Math.max(200, slot.current.offsetWidth || 320)),
        );
        id.renderButton(slot.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: signup ? "signup_with" : "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          width,
          locale: locale === "he" ? "iw" : "ru",
        });
        window.clearTimeout(timeout);
        onStatus("ready");
      } catch {
        if (!cancelled) onStatus("off");
      }
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [clientId, locale, specialist, returnTo, signup, onStatus, onFailed]);

  return (
    <div className="flex min-h-11 flex-col items-center justify-center">
      <div
        ref={slot}
        className={pending ? "hidden" : "flex w-full justify-center"}
        data-testid="google-popup-button"
      />
      {pending && (
        <p role="status" className="text-sm text-foreground/70">
          {t.googleSigningIn}
        </p>
      )}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
