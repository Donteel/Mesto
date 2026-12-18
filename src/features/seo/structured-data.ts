import type { Locale } from "../../i18n/config";
import { mestoSummary, officialProfiles, type Faq } from "../about/content";

export function serializeJsonLd(data: Record<string, unknown>) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

// Who Mesto is, for search engines and AI assistants: what it does, where,
// in which languages, and its official accounts (sameAs).
const organization = (origin: string, locale: Locale = "ru") => ({
  "@type": "Organization",
  "@id": `${origin}/#organization`,
  name: "Mesto",
  alternateName: ["Место", "מקום", "mesto-dev.com"],
  url: origin,
  description: mestoSummary[locale],
  logo: {
    "@type": "ImageObject",
    url: `${origin}/icons/icon-512.png`,
    width: 512,
    height: 512,
  },
  areaServed: { "@type": "Country", name: "Israel" },
  knowsLanguage: ["ru", "he"],
  sameAs: officialProfiles.map((profile) => profile.url),
});

export function websiteStructuredData(
  origin: string,
  locale: Locale,
  title: string,
  description: string,
) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: origin,
        name: "Mesto",
        inLanguage: ["ru", "he"],
        publisher: { "@id": `${origin}/#organization` },
      },
      organization(origin, locale),
      {
        "@type": "CollectionPage",
        "@id": `${origin}/${locale}#webpage`,
        url: `${origin}/${locale}`,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { "@id": `${origin}/#website` },
      },
    ],
  };
}

function faqPage(id: string, url: string, locale: Locale, faq: Faq) {
  return {
    "@type": "FAQPage",
    "@id": id,
    url,
    inLanguage: locale,
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

/** About page: AboutPage about the organization, with its visible FAQ. */
export function aboutStructuredData(
  origin: string,
  locale: Locale,
  title: string,
  description: string,
  faq: Faq,
) {
  const url = `${origin}/${locale}/about`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { "@id": `${origin}/#website` },
        about: { "@id": `${origin}/#organization` },
      },
      organization(origin, locale),
      faqPage(`${url}#faq`, url, locale, faq),
    ],
  };
}

/** FAQ block shown on a page (only questions visible on that page). */
export function faqStructuredData(
  origin: string,
  locale: Locale,
  path: string,
  faq: Faq,
) {
  const url = `${origin}/${locale}${path}`;
  return {
    "@context": "https://schema.org",
    ...faqPage(`${url}#faq`, url, locale, faq),
  };
}

export type ServedArea = {
  type: "City" | "AdministrativeArea" | "Country";
  name: string;
};

export function profileStructuredData(
  origin: string,
  locale: Locale,
  profile: {
    slug: string;
    display_name: string;
    description: string;
    category?: string | null;
    /** Absolute image URLs: avatar, cover, first works. */
    images?: string[];
    /** Shown on the page as a call button. */
    telephone?: string | null;
    areas: ServedArea[];
    /** Services as listed on the page; price in shekels, 0 = not stated. */
    services?: { name: string; description?: string; price: number }[];
  },
) {
  const url = `${origin}/${locale}/p/${profile.slug}`;
  const category = profile.category?.trim();
  const services = profile.services ?? [];
  // Only what the page itself shows: no address (masters work on site), no
  // ratings or reviews (the site has none), no person/company guess.
  const business = {
    "@type": "ProfessionalService",
    "@id": `${url}#business`,
    url,
    name: profile.display_name,
    description: profile.description,
    ...(category ? { knowsAbout: category } : {}),
    ...(profile.images?.length
      ? {
          image:
            profile.images.length === 1 ? profile.images[0] : profile.images,
        }
      : {}),
    ...(profile.telephone ? { telephone: profile.telephone } : {}),
    ...(profile.areas.length
      ? {
          areaServed: profile.areas.map((area) => ({
            "@type": area.type,
            name: area.name,
          })),
        }
      : {}),
    ...(services.length
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: category || profile.display_name,
            itemListElement: services.map((service) => ({
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: service.name,
                ...(service.description?.trim()
                  ? { description: service.description.trim() }
                  : {}),
                ...(category ? { serviceType: category } : {}),
              },
              ...(service.price > 0
                ? { price: service.price.toFixed(2), priceCurrency: "ILS" }
                : {}),
            })),
          },
        }
      : {}),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: profile.display_name,
        description: profile.description,
        inLanguage: locale,
        isPartOf: { "@id": `${origin}/#website` },
        mainEntity: { "@id": `${url}#business` },
      },
      business,
    ],
  };
}

type QaAnswer = {
  id: string;
  text: string;
  published_at: string;
  author: { name: string; url?: string; organization: boolean };
};

/** QAPage for one question with answers; visitors can submit answers on the page. */
export function questionStructuredData(
  origin: string,
  locale: Locale,
  question: {
    slug: string;
    title: string;
    body: string;
    published_at: string | null;
  },
  answers: QaAnswer[],
) {
  const url = `${origin}/${locale}/questions/${question.slug}`;
  const answer = (row: QaAnswer) => ({
    "@type": "Answer",
    text: row.text,
    datePublished: row.published_at,
    url: `${url}#answer-${row.id}`,
    upvoteCount: 0,
    author: row.author.organization
      ? { "@type": "Organization", name: row.author.name, url: origin }
      : {
          "@type": "Person",
          name: row.author.name,
          ...(row.author.url ? { url: row.author.url } : {}),
        },
  });
  return {
    "@context": "https://schema.org",
    "@type": "QAPage",
    "@id": `${url}#webpage`,
    url,
    inLanguage: locale,
    mainEntity: {
      "@type": "Question",
      name: question.title,
      text: question.body || question.title,
      answerCount: answers.length,
      ...(question.published_at
        ? { datePublished: question.published_at }
        : {}),
      suggestedAnswer: answers.map(answer),
    },
  };
}
