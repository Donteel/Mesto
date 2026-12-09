import type { Locale } from "@/i18n/config";
import {
  LEGAL_CONTACT_EMAIL,
  LEGAL_UPDATED,
  legalDocs,
  legalLabels,
  type LegalDoc,
} from "./content";

export function LegalPage({ doc, locale }: { doc: LegalDoc; locale: Locale }) {
  const d = legalDocs[doc][locale];
  const t = legalLabels[locale];
  const updated = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${LEGAL_UPDATED}T00:00:00Z`));
  return (
    <article className="mx-auto max-w-3xl space-y-8 py-10 sm:py-16">
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {d.title}
        </h1>
        <p className="text-sm text-foreground/60">
          {t.updated}: <time dateTime={LEGAL_UPDATED}>{updated}</time>
        </p>
        <p className="text-lg leading-relaxed text-foreground/80">{d.intro}</p>
      </header>
      {d.sections.map((section) => (
        <section key={section.title} className="space-y-3">
          <h2 className="text-xl font-semibold">{section.title}</h2>
          <ul className="list-disc space-y-2 ps-5 leading-relaxed text-foreground/85">
            {section.body.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
      {LEGAL_CONTACT_EMAIL && (
        <p className="border-t border-border pt-6 text-foreground/80">
          {t.contact}{" "}
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}`}
            className="underline"
            dir="ltr"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>
        </p>
      )}
    </article>
  );
}
