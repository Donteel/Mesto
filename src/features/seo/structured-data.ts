import type { Locale } from "../../i18n/config";
import { averageOf } from "../reviews/rating";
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
  alternateName: ["Место", "מקום", "mesto.co.il", "mesto-dev.com"],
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

/** Byline for texts Mesto itself writes (news, About, answers). */
export const teamName: Record<Locale, string> = {
  ru: "Команда Mesto",
  he: "צוות Mesto",
};

/** Author of site texts: the Mesto team, a part of the organization. */
export const teamAuthor = (origin: string, locale: Locale) => ({
  "@type": "Organization",
  name: teamName[locale],
  url: `${origin}/${locale}/about`,
  parentOrganization: { "@id": `${origin}/#organization` },
});

/** Who wrote and when: shared fields for pages written by the team. */
const authored = (
  origin: string,
  locale: Locale,
  dates: { published?: string | null; modified?: string | null },
) => ({
  author: teamAuthor(origin, locale),
  publisher: { "@id": `${origin}/#organization` },
  ...(dates.published ? { datePublished: dates.published } : {}),
  ...(dates.modified ? { dateModified: dates.modified } : {}),
});

/**
 * A plain page the team wrote (About, rules, terms, landing pages): WebPage
 * with author, publisher and the date its text last changed.
 */
export function teamPageStructuredData(
  origin: string,
  locale: Locale,
  page: {
    path: string;
    name: string;
    description: string;
    type?: "WebPage" | "AboutPage";
    /** ISO date the page text last changed; only a real date. */
    modified?: string | null;
  },
) {
  const url = `${origin}/${locale}${page.path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": page.type ?? "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: page.name,
        description: page.description,
        inLanguage: locale,
        isPartOf: { "@id": `${origin}/#website` },
        ...authored(origin, locale, { modified: page.modified }),
      },
      organization(origin, locale),
    ],
  };
}

/** One news post: NewsArticle by the Mesto team with real dates. */
export function newsStructuredData(
  origin: string,
  locale: Locale,
  post: {
    id: string;
    title: string;
    description: string;
    published_at: string;
    updated_at: string;
    /** Absolute URLs of the pictures in the post; the site card if none. */
    images?: string[];
  },
) {
  const url = `${origin}/${locale}/news/${post.id}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsArticle",
        "@id": `${url}#article`,
        url,
        mainEntityOfPage: url,
        headline: post.title.slice(0, 110),
        description: post.description,
        inLanguage: locale,
        image: post.images?.length
          ? post.images
          : [`${origin}/og/home-${locale}.jpg`],
        isPartOf: { "@id": `${origin}/#website` },
        ...authored(origin, locale, {
          published: post.published_at,
          modified: post.updated_at,
        }),
      },
      organization(origin, locale),
    ],
  };
}

/** One article of the Mesto team, with real dates. */
export function articleStructuredData(
  origin: string,
  locale: Locale,
  article: {
    path: string;
    title: string;
    description: string;
    published: string;
    updated: string;
  },
) {
  const url = `${origin}/${locale}${article.path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        url,
        mainEntityOfPage: url,
        headline: article.title.slice(0, 110),
        description: article.description,
        inLanguage: locale,
        image: [`${origin}/og/home-${locale}.jpg`],
        isPartOf: { "@id": `${origin}/#website` },
        ...authored(origin, locale, {
          published: article.published,
          modified: article.updated,
        }),
      },
      organization(origin, locale),
    ],
  };
}

export type Crumb = { name: string; path: string };

/** Path to the page, as a visitor walks it; `path` includes the language. */
export const breadcrumbList = (origin: string, crumbs: Crumb[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((crumb, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: crumb.name,
    item: `${origin}${crumb.path}`,
  })),
});

/** A page that lists other pages (services, news, questions). */
export function listStructuredData(
  origin: string,
  locale: Locale,
  page: {
    path: string;
    name: string;
    description: string;
    /** Pages linked from the list, in the order shown. */
    items: Crumb[];
    crumbs?: Crumb[];
  },
) {
  const url = `${origin}/${locale}${page.path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#webpage`,
        url,
        name: page.name,
        description: page.description,
        inLanguage: locale,
        isPartOf: { "@id": `${origin}/#website` },
        publisher: { "@id": `${origin}/#organization` },
        ...(page.items.length
          ? {
              mainEntity: {
                "@type": "ItemList",
                numberOfItems: page.items.length,
                itemListElement: page.items.map((item, index) => ({
                  "@type": "ListItem",
                  position: index + 1,
                  name: item.name,
                  url: `${origin}${item.path}`,
                })),
              },
            }
          : {}),
      },
      ...(page.crumbs ? [breadcrumbList(origin, page.crumbs)] : []),
    ],
  };
}

export function websiteStructuredData(
  origin: string,
  locale: Locale,
  title: string,
  description: string,
  /** When the catalog last changed (newest published page). */
  modified?: string | null,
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
        publisher: { "@id": `${origin}/#organization` },
        ...(modified ? { dateModified: modified } : {}),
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
  modified?: string,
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
        ...authored(origin, locale, { modified }),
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

const weekDays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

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
    /** Weekly hours as shown on the page, Sunday first; null = closed. */
    hours?: ({ open: string; close: string } | null)[] | null;
    /** Published reviews as shown on the page; null while there are none to show. */
    reviews?: {
      count: number;
      sum: number;
      items: {
        author: string;
        rating: number;
        body: string;
        published: string;
      }[];
    } | null;
    /** Section pages above this one. */
    crumbs?: Crumb[];
  },
) {
  const url = `${origin}/${locale}/p/${profile.slug}`;
  const category = profile.category?.trim();
  const services = profile.services ?? [];
  const reviews = profile.reviews?.count ? profile.reviews : null;
  // Only what the page itself shows: no address (masters work on site), no
  // person/company guess, a rating only from real published reviews.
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
    ...(profile.hours?.some(Boolean)
      ? {
          openingHoursSpecification: profile.hours.flatMap((day, index) =>
            day
              ? [
                  {
                    "@type": "OpeningHoursSpecification",
                    dayOfWeek: `https://schema.org/${weekDays[index]}`,
                    opens: day.open,
                    closes: day.close,
                  },
                ]
              : [],
          ),
        }
      : {}),
    ...(reviews
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: averageOf(reviews),
            reviewCount: reviews.count,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.items.map((item) => ({
            "@type": "Review",
            author: { "@type": "Person", name: item.author },
            datePublished: item.published.slice(0, 10),
            reviewRating: {
              "@type": "Rating",
              ratingValue: item.rating,
              bestRating: 5,
              worstRating: 1,
            },
            ...(item.body ? { reviewBody: item.body } : {}),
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
      ...(profile.crumbs?.length
        ? [
            breadcrumbList(origin, [
              ...profile.crumbs,
              {
                name: profile.display_name,
                path: `/${locale}/p/${profile.slug}`,
              },
            ]),
          ]
        : []),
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
    /** Asked by the Mesto team, as the page says. */
    asked_by_team?: boolean;
  },
  answers: QaAnswer[],
  crumbs: Crumb[] = [],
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
  const page = {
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
      ...(question.asked_by_team ? { author: teamAuthor(origin, locale) } : {}),
      suggestedAnswer: answers.map(answer),
    },
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      page,
      ...(crumbs.length ? [breadcrumbList(origin, crumbs)] : []),
    ],
  };
}
