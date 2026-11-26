import { describe, expect, it } from "vitest";
import {
  localizedAlternates,
  publicMetadata,
} from "../../src/features/seo/metadata";
import {
  profileStructuredData,
  websiteStructuredData,
  serializeJsonLd,
} from "../../src/features/seo/structured-data";

describe("public SEO", () => {
  it("keeps canonical and reciprocal languages on the exact public page", () => {
    expect(
      localizedAlternates("https://mesto-dev.com", "he", "/p/anna"),
    ).toEqual({
      canonical: "https://mesto-dev.com/he/p/anna",
      languages: {
        ru: "https://mesto-dev.com/ru/p/anna",
        he: "https://mesto-dev.com/he/p/anna",
        "x-default": "https://mesto-dev.com/ru/p/anna",
      },
    });
    expect(
      localizedAlternates("https://mesto-dev.com", "ru", "/news?page=2")
        .canonical,
    ).toContain("/ru/news?page=2");
  });
  it("supplies absolute social images and localized previews", () => {
    const metadata = publicMetadata(
      "https://mesto-dev.com",
      "he",
      "",
      "Mesto",
      "תיאור",
    );
    expect(metadata.openGraph).toMatchObject({
      url: "https://mesto-dev.com/he",
      locale: "he_IL",
      alternateLocale: ["ru_RU"],
      description: "תיאור",
      images: [
        {
          url: "https://mesto-dev.com/og/home-he.jpg",
          width: 1200,
          height: 630,
          alt: "Mesto",
        },
      ],
    });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });
  it("describes only public services without invented person, address or reviews", () => {
    const data = profileStructuredData("https://mesto-dev.com", "ru", {
      slug: "anna",
      display_name: "Анна",
      description: "Ремонт",
      category: "Ремонт техники",
      serviceCountry: true,
    });
    expect(data).toMatchObject({
      "@type": "WebPage",
      url: "https://mesto-dev.com/ru/p/anna",
      inLanguage: "ru",
      mainEntity: {
        "@type": "Service",
        name: "Анна",
        serviceType: "Ремонт техники",
        areaServed: { "@type": "Country", name: "Israel" },
      },
    });
    expect(JSON.stringify(data)).not.toMatch(
      /aggregateRating|reviewCount|PostalAddress|Person/,
    );
    expect(
      websiteStructuredData("https://mesto-dev.com", "he", "Mesto", "תיאור"),
    ).toMatchObject({
      "@graph": expect.arrayContaining([
        expect.objectContaining({ "@type": "WebSite" }),
        expect.objectContaining({
          "@type": "CollectionPage",
          inLanguage: "he",
        }),
      ]),
    });
  });
  it("cannot close the JSON-LD script with user-supplied text", () => {
    const value = {
      name: '</script><script>alert("x")</script>',
      description: "אנה",
    };
    const encoded = serializeJsonLd(value);
    expect(encoded).not.toContain("<");
    expect(JSON.parse(encoded)).toEqual(value);
  });
});
