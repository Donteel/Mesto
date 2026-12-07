"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Locale } from "@/i18n/config";
import { consentMessages } from "./messages";

type Choice = {
  terms: boolean;
  marketing: boolean;
  /** Returns false (and points at the checkbox) when terms are not ticked. */
  check: () => boolean;
};

const ConsentContext = createContext<Choice | null>(null);

/** Register page only: null elsewhere, so login forms send nothing extra. */
export function useConsentChoice() {
  return useContext(ConsentContext);
}

/** Hidden copies of the choice for a form that sits outside the boxes. */
export function ConsentInputs() {
  const choice = useConsentChoice();
  if (!choice) return null;
  return (
    <>
      {choice.terms && <input type="hidden" name="consent" value="yes" />}
      {choice.marketing && <input type="hidden" name="marketing" value="yes" />}
    </>
  );
}

export function ConsentCheckboxes({
  locale,
  terms,
  marketing,
  onTerms,
  onMarketing,
  missing,
  termsRef,
  idPrefix = "consent",
}: {
  locale: Locale;
  terms: boolean;
  marketing: boolean;
  onTerms: (value: boolean) => void;
  onMarketing: (value: boolean) => void;
  missing: boolean;
  termsRef?: React.Ref<HTMLInputElement>;
  idPrefix?: string;
}) {
  const t = consentMessages[locale];
  const box =
    "mt-0.5 size-5 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-primary";
  const link = "text-primary underline underline-offset-4";
  return (
    <fieldset className="consent-fields space-y-3 text-sm leading-relaxed">
      <div>
        <label className="flex items-start gap-3">
          <input
            ref={termsRef}
            id={`${idPrefix}-terms`}
            name="consent"
            value="yes"
            type="checkbox"
            checked={terms}
            onChange={(event) => onTerms(event.target.checked)}
            className={box}
            aria-invalid={missing}
            aria-describedby={missing ? `${idPrefix}-error` : undefined}
          />
          <span>
            {t.termsBefore}
            <Link href={`/${locale}/terms`} target="_blank" className={link}>
              {t.termsLink}
            </Link>
            {t.and}
            <Link href={`/${locale}/privacy`} target="_blank" className={link}>
              {t.privacyLink}
            </Link>
          </span>
        </label>
        {missing && (
          <p
            id={`${idPrefix}-error`}
            role="alert"
            className="mt-2 ps-8 text-danger"
          >
            {t.required}
          </p>
        )}
      </div>
      <label className="flex items-start gap-3 text-foreground/80">
        <input
          id={`${idPrefix}-marketing`}
          name="marketing"
          value="yes"
          type="checkbox"
          checked={marketing}
          onChange={(event) => onMarketing(event.target.checked)}
          className={box}
        />
        <span>{t.marketing}</span>
      </label>
    </fieldset>
  );
}

/**
 * One consent choice for both ways to register (Google and email). The boxes
 * are shown once, above both buttons; neither way continues until the terms
 * box is ticked. The newsletter box is optional and never pre-ticked.
 */
export function ConsentScope({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [missing, setMissing] = useState(false);
  const termsRef = useRef<HTMLInputElement>(null);
  const check = () => {
    if (terms) return true;
    setMissing(true);
    termsRef.current?.focus();
    termsRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    return false;
  };
  return (
    <ConsentContext.Provider value={{ terms, marketing, check }}>
      <div className="mb-6 rounded-md border border-border p-4">
        <ConsentCheckboxes
          locale={locale}
          terms={terms}
          marketing={marketing}
          onTerms={(value) => {
            setTerms(value);
            if (value) setMissing(false);
          }}
          onMarketing={setMarketing}
          missing={missing}
          termsRef={termsRef}
        />
      </div>
      {children}
    </ConsentContext.Provider>
  );
}
