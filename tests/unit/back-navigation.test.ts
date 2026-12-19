import { describe, expect, it } from "vitest";
import { parentHref, samePage } from "@/components/layout/back-navigation";

describe("parentHref", () => {
  it.each([
    ["/ru", "", null],
    ["/ru/dashboard", "", null],
    ["/ru/dashboard/profile", "", "/ru/dashboard"],
    ["/he/dashboard/personal", "", "/he/dashboard"],
    ["/ru/messages", "", "/ru/dashboard"],
    ["/ru/messages/abc", "", "/ru/messages"],
    ["/ru/messages/new", "profile=x", "/ru/messages"],
    ["/ru/p/anna", "", "/ru?view=catalog#catalog"],
    ["/ru/p/anna", "preview=1&section=works", "/ru/dashboard/profile#works"],
    ["/ru/p/anna", "preview=1&section=<x>", "/ru/dashboard/profile"],
    ["/ru/p/anna/posts", "", "/ru/p/anna"],
    ["/he/p/anna/posts/ab12cd34", "", "/he/p/anna/posts"],
    ["/ru/feed", "", null],
    ["/ru/masters", "", null],
    ["/ru/services", "", null],
    ["/he/services/repair", "", "/he/services"],
    ["/ru/news", "", null],
    ["/ru/news/12", "", "/ru/news"],
    ["/ru/c/plumber", "", "/ru/services"],
    ["/ru/c/plumber/haifa", "", "/ru/c/plumber"],
    ["/ru/questions/ask", "", "/ru/questions"],
    ["/ru/login", "", "/ru"],
    ["/ru/register", "", "/ru"],
    ["/ru/forgot-password", "", "/ru/login"],
    ["/ru/reset-password", "", "/ru/login"],
    ["/ru/admin", "", "/ru/dashboard"],
    ["/ru/admin/accounts", "", "/ru/admin"],
    ["/ru/admin/news/5", "", "/ru/admin/news"],
    ["/ru/admin/categories/new", "", "/ru/admin/categories"],
    ["/ru/admin/profiles/7/edit", "", "/ru/admin/profiles"],
    ["/ru/admin/categories/abc/edit", "", "/ru/admin/categories"],
    ["/ru/settings", "", "/ru"],
    [
      "/ru/settings",
      "next=%2Fru%2Fdashboard%2Fprofile",
      "/ru/dashboard/profile",
    ],
    ["/he/settings", "next=%2Fru%2Fnews", "/he/news"],
    ["/ru/settings", "next=https%3A%2F%2Fevil.example", "/ru"],
  ])("%s?%s goes up to %s", (path, search, parent) => {
    const locale = path.startsWith("/he") ? "he" : "ru";
    expect(parentHref(locale, path, search)).toBe(parent);
  });

  it("ignores paths of another language", () => {
    expect(parentHref("ru", "/he/news")).toBeNull();
  });
});

describe("samePage", () => {
  it("compares only the path", () => {
    expect(samePage("/ru?view=catalog#catalog", "/ru")).toBe(true);
    expect(
      samePage("/ru/dashboard/profile#works", "/ru/dashboard/profile"),
    ).toBe(true);
    expect(samePage("/ru/dashboard", "/ru/dashboard/profile")).toBe(false);
  });
});
