import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { catalogHref } from "@/features/catalog/schema";
import { landingMessages } from "./messages";
import { readPopularCategories } from "./categories";
import { ProfileShowcase } from "./showcase";
import { HowToVideo } from "./how-to-video";
import { masterFaq } from "@/features/about/content";
import { JsonLd } from "@/components/seo/json-ld";
import {
  faqStructuredData,
  teamPageStructuredData,
} from "@/features/seo/structured-data";
import { siteOrigin } from "@/lib/site";
import { Streamed } from "@/features/seo/streamed";

export function ClientIntro({
  locale,
  query = "",
  city,
  whole = false,
}: {
  locale: Locale;
  /** The reader is a robot: send the page in one piece. */
  whole?: boolean;
  /** Current catalog text search, shown back in the field. */
  query?: string;
  /** Current catalog city, kept when the visitor searches again. */
  city?: string;
}) {
  const t = landingMessages[locale].client;
  return (
    <section className="hero-panel home-intro client-intro">
      <div className="intro-copy">
        <h1 className="intro-title">{t.title}</h1>
        <p className="intro-description">{t.description}</p>
        <form
          action={`/${locale}#catalog`}
          method="get"
          role="search"
          className="intro-search"
        >
          <input type="hidden" name="view" value="catalog" />
          {city !== undefined && (
            <input type="hidden" name="city" value={city} />
          )}
          <label htmlFor="intro-q" className="sr-only">
            {t.searchLabel}
          </label>
          <input
            id="intro-q"
            name="q"
            type="search"
            dir="auto"
            maxLength={120}
            defaultValue={query}
            placeholder={t.searchPlaceholder}
            enterKeyHint="search"
          />
          <Button type="submit">{t.search}</Button>
        </form>
        <Streamed whole={whole}>
          <PopularCategories locale={locale} />
        </Streamed>
      </div>
      <div className="intro-showcase">
        <Streamed whole={whole}>
          <ProfileShowcase locale={locale} caption={t.showcaseCaption} />
        </Streamed>
      </div>
    </section>
  );
}

async function PopularCategories({ locale }: { locale: Locale }) {
  const t = landingMessages[locale].client;
  let categories: Awaited<ReturnType<typeof readPopularCategories>> = [];
  try {
    categories = await readPopularCategories(locale);
  } catch {
    return null;
  }
  if (!categories.length) return null;
  return (
    <nav aria-label={t.categoriesLabel} className="intro-categories">
      {categories.map((category) => (
        <Link
          key={category.code}
          href={`${catalogHref(locale, {
            q: "",
            city: "",
            category: category.code,
            sort: "",
            page: 1,
          })}#catalog`}
        >
          {category.name}
        </Link>
      ))}
    </nav>
  );
}

export function MasterInvite({ locale }: { locale: Locale }) {
  const t = landingMessages[locale].client;
  return (
    <aside className="master-invite">
      <p>
        <strong>{t.masterTitle}</strong>
        <span>{t.masterText}</span>
      </p>
      <Link href={`/${locale}/masters`}>
        {t.masterLink}
        <span aria-hidden="true" className="master-invite-arrow">
          →
        </span>
      </Link>
    </aside>
  );
}

export function MastersLanding({
  locale,
  signedIn,
}: {
  locale: Locale;
  signedIn: boolean;
}) {
  const t = landingMessages[locale].master;
  const start = signedIn
    ? `/${locale}/dashboard`
    : `/${locale}/register?intent=specialist`;
  const label = signedIn ? t.open : t.create;
  return (
    <div className="masters-page">
      <JsonLd
        data={teamPageStructuredData(siteOrigin(), locale, {
          path: "/masters",
          name: t.metaTitle,
          description: t.metaDescription,
        })}
      />
      <section className="hero-panel home-intro masters-intro">
        <div className="intro-copy">
          <h1 className="intro-title">{t.title}</h1>
          <p className="intro-description">{t.description}</p>
          <ol className="masters-steps" aria-label={t.stepsLabel}>
            {t.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="intro-actions">
            <Button asChild size="lg">
              <Link href={start}>{label}</Link>
            </Button>
          </div>
          <HowToVideo copy={t.video} mode="row" />
          {!signedIn && (
            <div className="intro-meta">
              <Link href={`/${locale}/login`}>{t.login}</Link>
            </div>
          )}
        </div>
        <div className="intro-showcase howto">
          <HowToVideo copy={t.video} mode="card" />
        </div>
      </section>
      <section aria-labelledby="masters-benefits" className="masters-section">
        <h2 id="masters-benefits">{t.benefitsTitle}</h2>
        <ul className="masters-benefits">
          {t.benefits.map(([title, text], index) => (
            <li key={title}>
              <span aria-hidden="true" className="masters-benefit-icon">
                {benefitIcons[index]}
              </span>
              <strong>{title}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="masters-faq" className="masters-section">
        <JsonLd
          data={faqStructuredData(
            siteOrigin(),
            locale,
            "/masters",
            masterFaq[locale],
          )}
        />
        <h2 id="masters-faq">{t.faqTitle}</h2>
        <div className="masters-faq">
          {masterFaq[locale].map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="masters-section masters-final">
        <h2>{t.finalTitle}</h2>
        <p>{t.finalText}</p>
        <Button asChild size="lg">
          <Link href={start}>{label}</Link>
        </Button>
      </section>
    </div>
  );
}

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const benefitIcons = [
  <svg key="link" {...iconProps}>
    <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" />
    <path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
  </svg>,
  <svg key="works" {...iconProps}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="9" cy="10" r="2" />
    <path d="m21 16-5-5-9 9" />
  </svg>,
  <svg key="chat" {...iconProps}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
  </svg>,
  <svg key="search" {...iconProps}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-4-4" />
  </svg>,
];
