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
      telephone: "+972501234567",
      images: ["https://mesto-dev.com/api/public-images/a"],
      areas: [
        { type: "City", name: "Хайфа" },
        { type: "AdministrativeArea", name: "Север" },
      ],
      services: [
        { name: "Диагностика", price: 150 },
        { name: "Выезд", price: 0 },
      ],
    });
    expect(data["@graph"][0]).toMatchObject({
      "@type": "WebPage",
      url: "https://mesto-dev.com/ru/p/anna",
      inLanguage: "ru",
      mainEntity: { "@id": "https://mesto-dev.com/ru/p/anna#business" },
    });
    expect(data["@graph"][1]).toMatchObject({
      "@type": "ProfessionalService",
      name: "Анна",
      knowsAbout: "Ремонт техники",
      telephone: "+972501234567",
      image: "https://mesto-dev.com/api/public-images/a",
      areaServed: [
        { "@type": "City", name: "Хайфа" },
        { "@type": "AdministrativeArea", name: "Север" },
      ],
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        itemListElement: [
          {
            "@type": "Offer",
            price: "150.00",
            priceCurrency: "ILS",
            itemOffered: { "@type": "Service", name: "Диагностика" },
          },
          { "@type": "Offer", itemOffered: { name: "Выезд" } },
        ],
      },
    });
    expect(JSON.stringify(data)).toContain('"serviceType":"Ремонт техники"}}]');
    expect(JSON.stringify(data)).not.toMatch(
      /aggregateRating|reviewCount|PostalAddress|Person/,
    );
    expect(
      websiteStructuredData("https://mesto-dev.com", "he", "Mesto", "תיאור"),
    ).toMatchObject({
      "@graph": expect.arrayContaining([
        expect.objectContaining({ "@type": "WebSite" }),
        expect.objectContaining({ "@type": "Organization", name: "Mesto" }),
        expect.objectContaining({
          "@type": "CollectionPage",
          inLanguage: "he",
        }),
      ]),
    });
  });
  it("adds visible hours and the path to the page, only when given", () => {
    const base = {
      slug: "anna",
      display_name: "Анна",
      description: "Ремонт",
      areas: [],
    };
    const plain = JSON.stringify(
      profileStructuredData("https://mesto.co.il", "ru", base),
    );
    expect(plain).not.toMatch(/openingHours|BreadcrumbList/);
    const closed = Array(6).fill(null);
    const data = profileStructuredData("https://mesto.co.il", "ru", {
      ...base,
      hours: [{ open: "09:00", close: "18:00" }, ...closed],
      crumbs: [{ name: "Все услуги", path: "/ru/services" }],
    });
    expect(data["@graph"][1]).toMatchObject({
      openingHoursSpecification: [
        {
          dayOfWeek: "https://schema.org/Sunday",
          opens: "09:00",
          closes: "18:00",
        },
      ],
    });
    expect(data["@graph"][2]).toEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Все услуги",
          item: "https://mesto.co.il/ru/services",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Анна",
          item: "https://mesto.co.il/ru/p/anna",
        },
      ],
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
