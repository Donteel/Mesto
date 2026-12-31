import type { Metadata } from "next";
import type { Locale } from "../../i18n/config";

export function localizedAlternates(origin: string, locale: Locale, path = "") {
  return {
    canonical: `${origin}/${locale}${path}`,
    languages: {
      ru: `${origin}/ru${path}`,
      he: `${origin}/he${path}`,
      "x-default": `${origin}/ru${path}`,
    },
  };
}

/**
 * Search results and deep pages: for visitors, not for the index. No canonical
 * or hreflang here: "drop this page" and "this page equals that one" are
 * opposite signals, and the first could spread to the page it points at.
 */
export function hiddenFromSearch(metadata: Metadata): Metadata {
  return {
    ...metadata,
    alternates: undefined,
    robots: { index: false, follow: true },
  };
}

export function publicMetadata(
  origin: string,
  locale: Locale,
  path: string,
  title: string,
  description: string,
  image = `home-${locale}.jpg`,
): Metadata {
  const imageUrl = `${origin}/og/${image}`;
  return {
    title,
    description,
    alternates: localizedAlternates(origin, locale, path),
    openGraph: {
      type: "website",
      title,
      description,
      url: `${origin}/${locale}${path}`,
      siteName: "Mesto",
      locale: locale === "he" ? "he_IL" : "ru_RU",
      alternateLocale: [locale === "he" ? "ru_RU" : "he_IL"],
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: imageUrl, alt: title }],
    },
  };
}
