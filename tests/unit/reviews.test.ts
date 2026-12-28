import { describe, expect, it } from "vitest";
import {
  averageOf,
  averageText,
  badgeOf,
  ratingFromStars,
} from "@/features/reviews/rating";
import { reviewMessages } from "@/features/reviews/messages";
import {
  reviewPageSchema,
  saveReviewSchema,
  reportReviewSchema,
} from "@/features/reviews/schema";
import { renderReviewEmail } from "@/features/reviews/email";
import { renderReviewNotice } from "@/features/telegram/notices";
import { renderAlert } from "@/features/owner-alerts/telegram";
import { authDestination } from "@/features/auth/redirect";
import { profileStructuredData } from "@/features/seo/structured-data";
import { catalogHref, catalogSchema } from "@/features/catalog/schema";

describe("average rating", () => {
  it("shows one digit with ordinary rounding", () => {
    // 4.84 and 4.86 from a hundred reviews.
    expect(averageText({ count: 100, sum: 484 }, "ru")).toBe("4,8");
    expect(averageText({ count: 100, sum: 486 }, "ru")).toBe("4,9");
    expect(averageText({ count: 100, sum: 486 }, "he")).toBe("4.9");
    expect(averageText({ count: 2, sum: 10 }, "ru")).toBe("5,0");
    // 4.95 rounds up by the ordinary rule, 4.94 does not.
    expect(averageOf({ count: 100, sum: 494 })).toBe(4.9);
  });
  it("has no number without reviews", () => {
    expect(averageOf({ count: 0, sum: 0 })).toBeNull();
    expect(averageText({ count: 0, sum: 0 }, "ru")).toBe("");
  });
  it("adds up the breakdown by stars", () => {
    expect(ratingFromStars([1, 0, 0, 2, 3])).toEqual({ count: 6, sum: 24 });
    expect(ratingFromStars([0, 0, 0, 0, 0])).toEqual({ count: 0, sum: 0 });
  });
});

describe("high rating badge", () => {
  it.each([
    [4, 20, null], // four fives are not enough
    [5, 24, "high"], // exactly 4.8
    [5, 23, null],
    [100, 479, null], // 4.79 is shown as 4,8 but is below it
    [100, 480, "high"],
    [0, 0, null],
  ])("%i reviews with %i stars: %s", (count, sum, badge) => {
    expect(badgeOf({ count, sum })).toBe(badge);
  });
});

describe("words", () => {
  it.each([
    [1, "1 отзыв"],
    [2, "2 отзыва"],
    [4, "4 отзыва"],
    [5, "5 отзывов"],
    [11, "11 отзывов"],
    [12, "12 отзывов"],
    [14, "14 отзывов"],
    [21, "21 отзыв"],
    [22, "22 отзыва"],
    [25, "25 отзывов"],
    [111, "111 отзывов"],
    [101, "101 отзыв"],
  ])("Russian plural of %i", (n, text) => {
    expect(reviewMessages.ru.count(n)).toBe(text);
  });
  it("counts in Hebrew", () => {
    expect(reviewMessages.he.count(1)).toBe("ביקורת אחת");
    expect(reviewMessages.he.count(18)).toBe("18 ביקורות");
  });
  it("uses the agreed neutral labels", () => {
    expect(reviewMessages.ru.none).toBe("Пока нет отзывов");
    expect(reviewMessages.he.none).toBe("עדיין אין ביקורות");
  });
});

describe("what the server accepts", () => {
  const review = { slug: "anna_nails", stars: 5, body: "", date: null };
  it("takes whole stars from 1 to 5 with or without a text", () => {
    expect(saveReviewSchema.safeParse(review).success).toBe(true);
    expect(
      saveReviewSchema.safeParse({ ...review, body: "Всё отлично!" }).success,
    ).toBe(true);
    for (const stars of [0, 6, 4.5, "5", null])
      expect(saveReviewSchema.safeParse({ ...review, stars }).success).toBe(
        false,
      );
  });
  it("refuses short and too long texts and wrong dates", () => {
    for (const body of ["коротко", "а".repeat(2001)])
      expect(saveReviewSchema.safeParse({ ...review, body }).success).toBe(
        false,
      );
    expect(
      saveReviewSchema.safeParse({ ...review, date: "2026-02-31" }).success,
    ).toBe(false);
  });
  it("knows the complaint reasons", () => {
    const id = "6f1f6a0e-7a53-4a7e-9f5c-0f9b3ad5f001";
    expect(
      reportReviewSchema.safeParse({ id, reason: "personal", note: "" })
        .success,
    ).toBe(true);
    expect(
      reportReviewSchema.safeParse({ id, reason: "dislike", note: "" }).success,
    ).toBe(false);
  });
  it("reads an empty review page", () => {
    expect(
      reviewPageSchema.safeParse({
        open: true,
        stars: [0, 0, 0, 0, 0],
        viewer: "guest",
        name: null,
        own: null,
        reviews: [],
      }).success,
    ).toBe(true);
  });
});

describe("notices", () => {
  const job = {
    id: 7,
    kind: "new_review",
    chat_id: 1,
    recipient_email: "master@example.test",
    locale: "ru",
    slug: "anna",
    master_name: "Анна",
    author_name: "Игорь <b>",
    rating: 5,
    body: "Очень доволен <script>",
  };
  const config = {
    apiKey: "k",
    from: "noreply@example.test",
    siteUrl: "https://mesto.test",
  };
  it("emails the master about a new review and the client about a reply", () => {
    const email = renderReviewEmail(job, config);
    expect(email.subject).toBe("Новый отзыв на вашей странице Mesto");
    expect(email.html).toContain("https://mesto.test/ru/p/anna?tab=reviews");
    expect(email.html).not.toContain("<script>");
    const reply = renderReviewEmail(
      { ...job, kind: "reply", locale: "he", body: "תודה" },
      config,
    );
    expect(reply.html).toContain('dir="rtl"');
    expect(reply.text).toContain("https://mesto.test/he/p/anna?tab=reviews");
  });
  it("refuses a broken target", () => {
    expect(() =>
      renderReviewEmail({ ...job, slug: "../evil" }, config),
    ).toThrow();
    expect(() => renderReviewEmail({ ...job, kind: "x" }, config)).toThrow();
  });
  it("writes safe Telegram messages", () => {
    const text = renderReviewNotice(job, "https://mesto.test");
    expect(text).toContain("5 из 5 (Игорь &lt;b&gt;)");
    expect(text).toContain("https://mesto.test/ru/p/anna?tab=reviews");
    expect(
      renderReviewNotice({ ...job, kind: "reply" }, "https://mesto.test"),
    ).toContain("<b>Анна</b>: ответ на ваш отзыв");
  });
  it("tells the site owner about complaints", () => {
    const text = renderAlert(
      {
        id: 1,
        kind: "review_reported",
        created_at: "2026-12-28T10:00:00Z",
        payload: {
          name: "Анна",
          slug: "anna",
          rating: 1,
          body: "Плохо",
          reason: "spam",
        },
      },
      "https://mesto.test",
    );
    expect(text).toContain("Жалоба на отзыв");
    expect(text).toContain("спам");
    expect(text).toContain("/ru/admin/reviews?filter=reported");
  });
});

describe("coming back after signing in", () => {
  it("returns to the reviews of a master and nowhere else", () => {
    const target = "/ru/p/anna_nails-2?tab=reviews";
    expect(authDestination(target, "ru")).toBe(target);
    expect(authDestination(`${target}&write=1`, "ru")).toBe(
      `${target}&write=1`,
    );
    for (const value of [
      "/he/p/anna?tab=reviews",
      "/ru/p/anna?tab=reviews&next=//evil.test",
      "/ru/p/../admin?tab=reviews",
      "//evil.test/ru/p/anna?tab=reviews",
      "/ru/p/anna",
    ])
      expect(authDestination(value, "ru")).toBe("/ru");
  });
});

describe("search engine markup", () => {
  const base = {
    slug: "anna",
    display_name: "Анна",
    description: "Маникюр",
    areas: [],
  };
  it("has no rating without published reviews", () => {
    for (const reviews of [undefined, null, { count: 0, sum: 0, items: [] }]) {
      const text = JSON.stringify(
        profileStructuredData("https://mesto.test", "ru", { ...base, reviews }),
      );
      expect(text).not.toContain("AggregateRating");
      expect(text).not.toContain('"Review"');
    }
  });
  it("repeats the rating and reviews the page shows", () => {
    const data = profileStructuredData("https://mesto.test", "ru", {
      ...base,
      reviews: {
        count: 2,
        sum: 9,
        items: [
          {
            author: "Игорь",
            rating: 5,
            body: "Отличная работа",
            published: "2026-12-01T10:00:00+00:00",
          },
        ],
      },
    });
    const business = data["@graph"].find(
      (item) => item["@type"] === "ProfessionalService",
    );
    expect(business).toMatchObject({
      aggregateRating: { ratingValue: 4.5, reviewCount: 2 },
      review: [
        {
          datePublished: "2026-12-01",
          reviewRating: { ratingValue: 5 },
          author: { name: "Игорь" },
        },
      ],
    });
  });
});

describe("catalog order", () => {
  it("keeps the rating order in links and ignores unknown ones", () => {
    const filters = catalogSchema.parse({ sort: "rating" });
    expect(catalogHref("ru", filters, 2)).toContain("sort=rating");
    expect(catalogSchema.parse({ sort: "drop table" }).sort).toBe("");
    expect(catalogHref("ru", catalogSchema.parse({}))).not.toContain("sort");
  });
});
