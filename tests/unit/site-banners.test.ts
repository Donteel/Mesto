import { describe, expect, it } from "vitest";
import { browserEventSchema } from "../../src/features/analytics/schema";
import { addClosed, parseClosed } from "../../src/features/banners/closed";
import {
  bannerHref,
  bannerState,
  israelToday,
  normalizeBannerUrl,
  placeBanners,
  sidePage,
} from "../../src/features/banners/presentation";
import { readBannerForm } from "../../src/features/banners/schema";

const origin = "https://mesto.test";

describe("banner addresses", () => {
  it.each([
    ["", ""],
    ["/news?a=1#b", "/news?a=1#b"],
    ["https://mesto.test/ru/news/1", "/news/1"],
    ["www.mesto.test/he", "/"],
    ["https://mesto.test/he?city=haifa", "/?city=haifa"],
    ["http://mesto.test/p/anna", "/p/anna"],
    ["https://mesto.test/heat", "/heat"],
    ["pay.example.com/x", "https://pay.example.com/x"],
    ["https://pay.example.com/x?y=1", "https://pay.example.com/x?y=1"],
  ])("stores %s as %s", (raw, stored) =>
    expect(normalizeBannerUrl(raw, origin)).toBe(stored),
  );
  it.each([
    "javascript:alert(1)",
    "//evil.test",
    "/\\evil.test",
    "https://mesto.test//evil.test",
    "http://pay.example.com",
    "https://user:pass@example.com",
    "mailto:a@b.co",
    "просто текст",
    "/r/anna",
    "/api/health",
    `https://example.com/${"x".repeat(500)}`,
  ])("refuses %s", (raw) => expect(normalizeBannerUrl(raw, origin)).toBeNull());
  it("opens site pages in the visitor's language", () => {
    expect(bannerHref("he", "/news")).toBe("/he/news");
    expect(bannerHref("ru", "/")).toBe("/ru");
    expect(bannerHref("ru", "/?city=haifa")).toBe("/ru?city=haifa");
    expect(bannerHref("ru", "https://a.test/")).toBe("https://a.test/");
  });
});

describe("banner places", () => {
  const banner = (id: number, show_sides: boolean, show_feed: boolean) => ({
    id,
    show_sides,
    show_feed,
  });
  it("gives two side places and one feed place to the newest", () => {
    const live = [
      banner(1, true, false),
      banner(2, true, true),
      banner(3, true, true),
    ];
    const { sides, feed } = placeBanners(live);
    expect(sides.map(({ id }) => id)).toEqual([1, 2]);
    expect(feed.map(({ id }) => id)).toEqual([2]);
  });
  it("shows side banners only on browsing pages", () => {
    for (const path of ["/ru", "/he/", "/ru/services/repair", "/ru/c/x/haifa"])
      expect(sidePage(path)).toBe("page");
    expect(sidePage("/ru/feed")).toBe("feed");
    for (const path of [
      "/ru/p/anna",
      "/ru/messages/1",
      "/ru/dashboard",
      "/ru/admin/banners",
      "/ru/login",
      "/ru/settings",
      "/ru/masters",
      "/ru/questions/ask",
    ])
      expect(sidePage(path)).toBeNull();
  });
});

describe("banner dates", () => {
  const dates = {
    active: true,
    starts_on: "2026-12-22",
    ends_on: "2026-12-24",
  };
  it("includes both days", () => {
    expect(bannerState(dates, "2026-12-21")).toBe("scheduled");
    expect(bannerState(dates, "2026-12-22")).toBe("live");
    expect(bannerState(dates, "2026-12-24")).toBe("live");
    expect(bannerState(dates, "2026-12-25")).toBe("ended");
    expect(bannerState({ ...dates, active: false }, "2026-12-22")).toBe("off");
  });
  it("counts days in Israel", () =>
    expect(israelToday(new Date("2026-12-22T22:30:00Z"))).toBe("2026-12-23"));
});

describe("closed banners", () => {
  it("keeps valid codes only, without repeats, newest last", () => {
    expect(parseClosed("aaaaaaaa.<script>.bbbbbbbb")).toEqual([
      "aaaaaaaa",
      "bbbbbbbb",
    ]);
    expect(addClosed("aaaaaaaa.bbbbbbbb", "aaaaaaaa")).toBe(
      "bbbbbbbb.aaaaaaaa",
    );
    let value = "";
    for (let i = 0; i < 60; i++)
      value = addClosed(value, i.toString(16).padStart(8, "0"));
    expect(parseClosed(value)).toHaveLength(40);
  });
});

describe("banner form", () => {
  const form = (patch: Record<string, string> = {}) => {
    const data = new FormData();
    const values: Record<string, string> = {
      title_ru: "Заголовок",
      title_he: "כותרת",
      body_ru: "Текст",
      body_he: "טקסט",
      show_sides: "yes",
      active: "yes",
      ...patch,
    };
    for (const [key, value] of Object.entries(values))
      if (value !== "-") data.set(key, value);
    return readBannerForm(data, origin);
  };
  it("reads a plain banner and drops button texts without an address", () =>
    expect(form({ button_ru: "Да" }).row).toMatchObject({
      url: "",
      button_ru: "",
      show_sides: true,
      show_feed: false,
      active: true,
      starts_on: null,
    }));
  it("needs nothing but the address for a link", () => {
    expect(form({ url: "https://a.test/pay" }).row).toMatchObject({
      url: "https://a.test/pay",
      button_ru: "Подробнее",
      button_he: "לפרטים",
    });
    expect(form({ url: "/news", button_ru: "Да" }).row).toMatchObject({
      button_ru: "Да",
      button_he: "לפרטים",
    });
  });
  it("lets a picture stand without a text", () => {
    const image = "0b9c1d2e-0000-4000-8000-000000000001-a";
    expect(
      form({ body_ru: "", body_he: "", image_he: image }).row,
    ).toMatchObject({ body_ru: "", image_ru: "", image_he: image });
    expect(form({ body_he: "" }).error).toBe("body");
    expect(form({ image_ru: "../secret" }).error).toBe("invalid");
  });
  it("counts a line break once", () =>
    expect(form({ body_ru: `${"я\r\n".repeat(99)}яя` }).row).toBeDefined());
  it.each([
    [{ title_he: " " }, "title"],
    [{ body_ru: "я".repeat(201) }, "body"],
    [{ url: "javascript:alert(1)" }, "url"],
    [{ url: "/news", button_ru: "я".repeat(25) }, "button"],
    [{ show_sides: "-" }, "place"],
    [{ starts_on: "2026-12-22", ends_on: "2026-12-21" }, "dates"],
    [{ starts_on: "2026-02-31" }, "invalid"],
  ])("explains %o", (patch, error) =>
    expect(form(patch as Record<string, string>).error).toBe(error),
  );
});

it("counts banners by their short code only", () => {
  const event = { event: "banner_shown", banner: "0a1b2c3d" };
  expect(browserEventSchema.safeParse(event).success).toBe(true);
  expect(
    browserEventSchema.safeParse({ ...event, banner: "anna" }).success,
  ).toBe(false);
  expect(
    browserEventSchema.safeParse({ ...event, url: "https://a.test" }).success,
  ).toBe(false);
});
