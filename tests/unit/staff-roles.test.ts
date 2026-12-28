import { describe, expect, it } from "vitest";
import { adminSections, staffCan } from "@/features/admin/roles";

describe("staff roles", () => {
  it("gives the full administrator everything", () => {
    for (const [, permission] of adminSections)
      expect(staffCan("admin", permission)).toBe(true);
    expect(staffCan("admin", "roles")).toBe(true);
  });
  it("lets an editor edit pages and news but not stats, bans or roles", () => {
    expect(staffCan("editor", "profiles.edit")).toBe(true);
    expect(staffCan("editor", "news.edit")).toBe(true);
    expect(staffCan("editor", "feed.moderate")).toBe(true);
    expect(staffCan("editor", "reviews.moderate")).toBe(true);
    for (const permission of [
      "analytics",
      "accounts.ban",
      "roles",
      "categories",
      "links",
      "banners",
      "themes",
      "team",
    ] as const)
      expect(staffCan("editor", permission)).toBe(false);
  });
  it("lets a moderator only moderate", () => {
    expect(staffCan("moderator", "profiles.moderate")).toBe(true);
    expect(staffCan("moderator", "news.moderate")).toBe(true);
    expect(staffCan("moderator", "feed.moderate")).toBe(true);
    expect(staffCan("moderator", "reviews.moderate")).toBe(true);
    expect(staffCan("moderator", "profiles.edit")).toBe(false);
    expect(staffCan("moderator", "news.edit")).toBe(false);
    expect(staffCan("moderator", "questions.edit")).toBe(false);
  });
  it("gives nothing without a role", () => {
    expect(staffCan(null, "profiles.view")).toBe(false);
  });
});
