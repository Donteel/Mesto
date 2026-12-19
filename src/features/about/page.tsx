import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { serviceGroups } from "@/features/services/groups";
import { JsonLd } from "@/components/seo/json-ld";
import { aboutStructuredData } from "@/features/seo/structured-data";
import { siteOrigin } from "@/lib/site";
import { TeamByline } from "@/components/seo/team-byline";
import {
  ABOUT_UPDATED,
  aboutCopy,
  clientFaq,
  officialProfiles,
} from "./content";

/** Live number of published specialist pages; null when unavailable. */
async function publishedCount() {
  try {
    const { count, error } = await publicClient()
      .from("published_profiles")
      .select("slug", { count: "exact", head: true });
    return error || count == null ? null : count;
  } catch {
    return null;
  }
}

/**
 * Plain "what is Mesto" page. Mostly text on purpose: it is the page people,
 * search engines and AI assistants read to learn what the site is.
 */
export async function AboutPage({ locale }: { locale: Locale }) {
  const t = aboutCopy[locale];
  const faq = clientFaq[locale];
  const count = await publishedCount();
  const href = (path: string) => `/${locale}${path}`;
  return (
    <article className="mx-auto max-w-3xl space-y-10 py-10 sm:py-16">
      <JsonLd
        data={aboutStructuredData(
          siteOrigin(),
          locale,
          t.metaTitle,
          t.metaDescription,
          faq,
          ABOUT_UPDATED,
        )}
      />
      <header className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {t.title}
        </h1>
        <TeamByline locale={locale} updated={ABOUT_UPDATED} />
        {t.intro.map((line) => (
          <p key={line} className="text-lg leading-relaxed text-foreground/80">
            {line}
          </p>
        ))}
        {count !== null && count > 0 && (
          <p className="leading-relaxed text-foreground/80">{t.count(count)}</p>
        )}
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.clientsTitle}</h2>
        <ul className="list-disc space-y-2 ps-5 leading-relaxed text-foreground/85">
          {t.clients.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="flex flex-wrap gap-x-5 gap-y-2">
          <Link className="underline" href={href("")}>
            {t.links.catalog}
          </Link>
          <Link className="underline" href={href("/services")}>
            {t.links.services}
          </Link>
          <Link className="underline" href={href("/questions")}>
            {t.links.questions}
          </Link>
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.groupsTitle}</h2>
        <ul className="flex flex-wrap gap-2">
          {serviceGroups.map((group) => (
            <li key={group.slug}>
              <Link
                href={href(`/services/${group.slug}`)}
                className="inline-block rounded-full border border-border px-3 py-1 text-sm hover:bg-muted"
              >
                {group[locale]}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.mastersTitle}</h2>
        <ul className="list-disc space-y-2 ps-5 leading-relaxed text-foreground/85">
          {t.masters.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p>
          <Link className="underline" href={href("/masters")}>
            {t.mastersLink}
          </Link>
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.honestTitle}</h2>
        <ul className="list-disc space-y-2 ps-5 leading-relaxed text-foreground/85">
          {t.honest.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p>
          <Link className="underline" href={href("/terms")}>
            {t.links.terms}
          </Link>
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t.faqTitle}</h2>
        <dl className="space-y-5">
          {faq.map((item) => (
            <div key={item.question} className="space-y-1">
              <dt className="font-semibold">{item.question}</dt>
              <dd className="leading-relaxed text-foreground/85">
                {item.answer}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="space-y-3 border-t border-border pt-6">
        <h2 className="text-xl font-semibold">{t.socialTitle}</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {officialProfiles.map((profile) => (
            <li key={profile.url}>
              <a
                className="underline"
                href={profile.url}
                rel="me noopener"
                target="_blank"
              >
                {profile.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
