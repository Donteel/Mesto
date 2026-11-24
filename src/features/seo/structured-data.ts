import type { Locale } from "../../i18n/config";

export function serializeJsonLd(data: Record<string, unknown>) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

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
      },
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

export function profileStructuredData(
  origin: string,
  locale: Locale,
  profile: {
    slug: string;
    display_name: string;
    description: string;
    category?: string | null;
    image?: string;
    serviceCountry: boolean;
  },
) {
  const url = `${origin}/${locale}/p/${profile.slug}`;
  // The model does not distinguish a person from a business. Describe visible
  // services without guessing an entity, physical address, prices or ratings.
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: profile.display_name,
    description: profile.description,
    inLanguage: locale,
    mainEntity: {
      "@type": "Service",
      "@id": `${url}#service`,
      url,
      name: profile.display_name,
      description: profile.description,
      ...(profile.category?.trim() ? { serviceType: profile.category } : {}),
      ...(profile.image ? { image: profile.image } : {}),
      ...(profile.serviceCountry
        ? { areaServed: { "@type": "Country", name: "Israel" } }
        : {}),
    },
  };
}
