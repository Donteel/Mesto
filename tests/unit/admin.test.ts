import { expect, it } from "vitest";
import {
  adminFilters,
  moderationSchema,
} from "../../src/features/admin/schema";

it("accepts only moderation actions with UUID targets", () => {
  expect(
    moderationSchema.safeParse({ profileId: "not-an-id", intent: "block" })
      .success,
  ).toBe(false);
  expect(
    moderationSchema.safeParse({
      profileId: "f98e0a22-1b41-4c84-8411-cedb4f9fa8aa",
      intent: "delete",
    }).success,
  ).toBe(false);
  expect(
    moderationSchema.parse({
      profileId: "f98e0a22-1b41-4c84-8411-cedb4f9fa8aa",
      intent: "allow",
    }).intent,
  ).toBe("allow");
});
it("validates list state and bounds paginated search", () => {
  expect(adminFilters.parse({})).toEqual({
    q: "",
    status: "all",
    page: 1,
  });
  for (const status of ["without_profile", "draft", "published", "blocked"])
    expect(adminFilters.parse({ status }).status).toBe(status);
  for (const value of [
    { status: "all-private" },
    { q: ["a", "b"] },
    { page: "10001" },
  ])
    expect(adminFilters.safeParse(value).success).toBe(false);
});
