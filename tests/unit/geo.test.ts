import { describe, expect, it } from "vitest";
import {
  aboutStructuredData,
  faqStructuredData,
  websiteStructuredData,
} from "../../src/features/seo/structured-data";
import {
  aboutCopy,
  clientFaq,
  masterFaq,
  officialProfiles,
} from "../../src/features/about/content";

const origin = "https://mesto-dev.com";

describe("AI assistant visibility (GEO)", () => {
  it("describes the organization with its official accounts", () => {
    const graph = websiteStructuredData(origin, "ru", "Mesto", "x")["@graph"];
    const org = graph.find((item) => item["@type"] === "Organization");
    expect(org).toMatchObject({
      description: expect.stringContaining("Израиле"),
      knowsLanguage: ["ru", "he"],
      sameAs: officialProfiles.map((profile) => profile.url),
    });
  });
  it("marks up exactly the visible FAQ, without ratings", () => {
    const data = faqStructuredData(origin, "he", "/masters", masterFaq.he);
    expect(data).toMatchObject({
      "@type": "FAQPage",
      url: `${origin}/he/masters`,
      inLanguage: "he",
    });
    expect(data.mainEntity).toHaveLength(masterFaq.he.length);
    expect(data.mainEntity[0]).toEqual({
      "@type": "Question",
      name: masterFaq.he[0].question,
      acceptedAnswer: { "@type": "Answer", text: masterFaq.he[0].answer },
    });
    const about = aboutStructuredData(origin, "ru", "t", "d", clientFaq.ru);
    expect(JSON.stringify(about)).toContain('"@type":"AboutPage"');
    expect(JSON.stringify(about)).not.toMatch(/aggregateRating|reviewCount/);
  });
  it("has the same copy in both languages and correct Russian plurals", () => {
    for (const key of ["clients", "masters", "honest", "intro"] as const)
      expect(aboutCopy.he[key]).toHaveLength(aboutCopy.ru[key].length);
    expect(masterFaq.he).toHaveLength(masterFaq.ru.length);
    expect(aboutCopy.ru.count(1)).toContain("1 опубликованная страница");
    expect(aboutCopy.ru.count(3)).toContain("3 опубликованные страницы");
    expect(aboutCopy.ru.count(12)).toContain("12 опубликованных страниц");
    expect(aboutCopy.ru.count(44)).toContain("44 опубликованные страницы");
  });
});
