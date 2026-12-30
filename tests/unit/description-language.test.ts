import { describe, expect, it } from "vitest";
import {
  descriptionFields,
  descriptionFor,
  storedDescriptions,
} from "../../src/features/profiles/description-language";

const ru = "Маникюр в Хайфе";
const he = "מניקור בחיפה";
const en = "Nails in Haifa";
const texts = (description: string, descriptionExtra = "") => ({
  description,
  descriptionExtra,
});

describe("descriptionFor", () => {
  it("shows each language its own text", () => {
    expect(descriptionFor("ru", ru, he)).toBe(ru);
    expect(descriptionFor("he", ru, he)).toBe(he);
    expect(descriptionFor("ru", he, ru)).toBe(ru);
  });
  it("falls back to the only text there is", () => {
    expect(descriptionFor("he", ru, "")).toBe(ru);
    expect(descriptionFor("ru", he, null)).toBe(he);
  });
  it("prefers English over the other language, never over the own one", () => {
    expect(descriptionFor("he", ru, en)).toBe(en);
    expect(descriptionFor("ru", ru, en)).toBe(ru);
    expect(descriptionFor("ru", en, he)).toBe(en);
    expect(descriptionFor("he", en, he)).toBe(he);
  });
});

describe("description form fields", () => {
  it("puts stored texts under their language, whichever is the main one", () => {
    expect(descriptionFields(texts(ru, he))).toEqual(texts(ru, he));
    expect(descriptionFields(texts(he, ru))).toEqual(texts(ru, he));
    expect(descriptionFields(texts(he))).toEqual(texts("", he));
    expect(descriptionFields(texts(en, ru))).toEqual(texts(ru, en));
    expect(descriptionFields(texts(en))).toEqual(texts(en));
    expect(descriptionFields(texts(""))).toEqual(texts(""));
  });
  it("stores a Hebrew-only text as the main one", () => {
    expect(storedDescriptions(texts("", he))).toEqual(texts(he));
    expect(storedDescriptions(texts("  ", he))).toEqual(texts(he));
    expect(storedDescriptions(texts(ru, he))).toEqual(texts(ru, he));
    expect(descriptionFields(storedDescriptions(texts("", he)))).toEqual(
      texts("", he),
    );
  });
});
