import { describe, expect, it } from "vitest";
import {
  cardText,
  orderFeedQuestions,
  pickRelated,
  questionOffset,
  questionSlots,
} from "@/features/questions/selection";

describe("question cards in the feed", () => {
  it("puts one after every three posts and tops the last page up to three", () => {
    expect(questionSlots(10, false)).toEqual([3, 6, 9]);
    expect(questionSlots(2, false)).toEqual([]);
    expect(questionSlots(2, true)).toEqual([2, 2, 2]);
    expect(questionSlots(4, true)).toEqual([3, 4, 4]);
    expect(questionSlots(0, true)).toEqual([0, 0, 0]);
  });

  it("keeps list items apart in the card text", () => {
    expect(
      cardText("Цены:\nлак: 100 ₪\nснятие: 20 ₪\nВ центре дороже.\nЕщё"),
    ).toBe("Цены: лак: 100 ₪; снятие: 20 ₪; В центре дороже. Ещё");
  });

  it("ignores a broken offset", () => {
    expect(questionOffset("6")).toBe(6);
    expect(questionOffset("-1")).toBe(0);
    expect(questionOffset(["1", "2"])).toBe(0);
    expect(questionOffset(undefined)).toBe(0);
  });

  it("shows new and unanswered questions first and rotates the rest daily", () => {
    const old = "2026-12-01T00:00:00Z";
    const rows = [
      { id: "new", answer_count: 1, published_at: "2026-12-30T00:00:00Z" },
      ...["a", "b", "c", "d", "e"].map((id) => ({
        id,
        answer_count: 1,
        published_at: old,
      })),
      { id: "open", answer_count: 0, published_at: old },
    ];
    const ids = (day: string) =>
      orderFeedQuestions(rows, new Date(day)).map((row) => row.id);
    const today = ids("2027-01-05T10:00:00Z");
    expect(today.slice(0, 2)).toEqual(["new", "open"]);
    expect([...today].sort()).toEqual(rows.map((row) => row.id).sort());
    expect(ids("2027-01-05T20:00:00Z")).toEqual(today);
    expect(ids("2027-01-06T10:00:00Z")).not.toEqual(today);
  });
});

describe("related questions", () => {
  const row = (id: string, section: string, category: string | null) => ({
    id,
    slug: id,
    title: id,
    section,
    category_code: category,
    published_at: "2026-12-07T06:00:00Z",
  });
  const rows = [
    ...Array.from({ length: 8 }, (_, i) => row(`home-${i}`, "home", "paint")),
    ...Array.from({ length: 4 }, (_, i) =>
      row(`pipe-${i}`, "home", "plumbing"),
    ),
    row("pets-0", "pets", "grooming"),
    row("other-0", "other", null),
  ];

  it("leaves no question without a link from another", () => {
    const linked = new Set(
      rows.flatMap((item) => pickRelated(item, rows).map((r) => r.id)),
    );
    expect([...linked].sort()).toEqual(rows.map((item) => item.id).sort());
  });

  it("starts with the same category and never repeats or links to itself", () => {
    for (const item of rows) {
      const picked = pickRelated(item, rows).map((r) => r.id);
      expect(picked.length).toBeLessThanOrEqual(5);
      expect(new Set(picked).size).toBe(picked.length);
      expect(picked).not.toContain(item.id);
    }
    expect(
      pickRelated(rows[8], rows)
        .slice(0, 3)
        .every((r) => r.category_code === "plumbing"),
    ).toBe(true);
  });

  it("copes with a single question", () => {
    expect(pickRelated(rows[0], [rows[0]])).toEqual([]);
  });
});
