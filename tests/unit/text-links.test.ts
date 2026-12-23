import { describe, expect, it } from "vitest";
import { splitTextLinks } from "@/lib/text-links";

const links = (text: string) =>
  splitTextLinks(text).flatMap((part) => (part.href ? [part.href] : []));

describe("splitTextLinks", () => {
  it.each([
    ["Мой сайт: https://example.com/a?b=1.", "https://example.com/a?b=1"],
    ["Работы (instagram.com/master_1)", "https://instagram.com/master_1"],
    ["www.example.co.il, звоните", "https://www.example.co.il"],
    ["האתר שלי www.example.co.il!", "https://www.example.co.il"],
    ["עבודות ב-instagram.com/name", "https://instagram.com/name"],
    [
      "https://ru.wikipedia.org/wiki/A_(B)",
      "https://ru.wikipedia.org/wiki/A_(B)",
    ],
    ["Пишите: t.me/name\nили звоните", "https://t.me/name"],
  ])("finds the link in %s", (text, href) => {
    expect(links(text)).toEqual([href]);
    expect(
      splitTextLinks(text)
        .map((part) => part.text)
        .join(""),
    ).toBe(text);
  });

  it.each([
    "Почта name@example.com",
    "Почта john.me@example.com",
    "Почта a@mail.example.com",
    "Опыт 10 лет.Работаю в г.Хайфа с 9.00 до 18.00",
    "photo.jpg и node.js",
    "javascript:alert(1)",
    "https://",
    "",
  ])("leaves %j as text", (text) => {
    expect(links(text)).toEqual([]);
    expect(
      splitTextLinks(text)
        .map((part) => part.text)
        .join(""),
    ).toBe(text);
  });

  it("finds several links", () => {
    expect(links("a.com и http://b.com/x")).toEqual([
      "https://a.com",
      "http://b.com/x",
    ]);
  });
});
