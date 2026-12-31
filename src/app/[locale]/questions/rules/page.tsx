import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { teamPageStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { questionMessages } from "@/features/questions/messages";
import { questionRules, RULES_UPDATED } from "@/features/questions/rules";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const rules = questionRules[locale];
  return publicMetadata(
    siteOrigin(),
    locale,
    "/questions/rules",
    `${rules.title} · Mesto`,
    rules.intro,
  );
}

export default async function QuestionRulesPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const rules = questionRules[locale];
  const t = questionMessages[locale];
  const updated = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${RULES_UPDATED}T00:00:00Z`));
  return (
    <article className="mx-auto max-w-3xl space-y-8 py-10 sm:py-16">
      <JsonLd
        data={teamPageStructuredData(siteOrigin(), locale, {
          path: "/questions/rules",
          name: rules.title,
          description: rules.intro,
          modified: RULES_UPDATED,
        })}
      />
      <Link
        href={`/${locale}/questions`}
        className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4"
      >
        {t.backToList}
      </Link>
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {rules.title}
        </h1>
        <p className="text-sm text-foreground/60">
          {t.rulesUpdated}: <time dateTime={RULES_UPDATED}>{updated}</time>
        </p>
        <p className="text-lg leading-relaxed text-foreground/80">
          {rules.intro}
        </p>
      </header>
      {rules.sections.map((section) => (
        <section key={section.title} className="space-y-3">
          <h2 className="text-xl font-semibold">{section.title}</h2>
          <ul className="list-disc space-y-2 ps-5 leading-relaxed text-foreground/85">
            {section.body.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
