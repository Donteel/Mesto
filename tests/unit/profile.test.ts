import { describe, expect, it } from "vitest";
import { slugProblem } from "../../src/features/profiles/slug";
import {
  draftSchema,
  normalizePhone,
} from "../../src/features/profiles/schema";

const draft = {
  slug: "anna-repair",
  displayName: "",
  description: "",
  categoryCode: "",
  phone: "",
  whatsapp: "",
  themeColor: "#245c46",
  revision: "0",
};

describe("profile drafts", () => {
  it("allows an incomplete draft and normalizes its values", () => {
    expect(draftSchema.parse(draft)).toMatchObject({
      revision: 0,
      phone: null,
      whatsapp: null,
      themeColor: "#245C46",
    });
  });
  it.each(["admin", "bad slug", "-anna", "anna-", "ab", "аnna"])(
    "rejects invalid or reserved slug %s",
    (slug) => {
      expect(draftSchema.safeParse({ ...draft, slug }).success).toBe(false);
    },
  );
  it("accepts underscores and turns capital letters into small ones", () => {
    expect(draftSchema.parse({ ...draft, slug: " Anna_Haifa-2 " }).slug).toBe(
      "anna_haifa-2",
    );
  });
  it.each([
    ["", "empty"],
    ["https://mesto-dev.com/ru/p/anna", "link"],
    ["анна", "characters"],
    ["anna haifa", "characters"],
    ["_anna", "separators"],
    ["anna__haifa", "separators"],
    ["ab", "short"],
    ["Admin", "reserved"],
    ["Anna_Haifa", null],
  ])("names what is wrong with address %s", (slug, problem) => {
    expect(slugProblem(slug)).toBe(problem);
  });
  it("rejects excessive text and unsafe revision values", () => {
    expect(
      draftSchema.safeParse({ ...draft, description: "x".repeat(3001) })
        .success,
    ).toBe(false);
    expect(draftSchema.safeParse({ ...draft, revision: "1.5" }).success).toBe(
      false,
    );
  });
});

describe("contact normalization", () => {
  it.each([
    ["050-123-4567", "+972501234567"],
    ["03 123 4567", "+97231234567"],
    ["00972 50 123 4567", "+972501234567"],
    ["972501234567", "+972501234567"],
    ["+1 (202) 555-0123", "+12025550123"],
    ["", null],
  ])("normalizes %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });
  it.each([
    "050ABC1234567",
    "javascript:12345678",
    "+012345678",
    "123",
    "+1234567890123456",
  ])("rejects invalid contact %s", (input) => {
    expect(normalizePhone(input)).toBeUndefined();
  });
});
