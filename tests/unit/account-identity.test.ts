import { describe, expect, it } from "vitest";
import {
  identityNameSchema,
  identityMutationSchema,
} from "@/features/account/schema";

describe("personal identity input", () => {
  it("accepts optional names and trims Russian or Hebrew names", () => {
    expect(identityNameSchema.parse("  Анна Леви  ")).toBe("Анна Леви");
    expect(identityNameSchema.parse("  אנה לוי  ")).toBe("אנה לוי");
    expect(identityNameSchema.parse("   ")).toBe("");
    expect(identityNameSchema.parse("A")).toBe("A");
  });
  it("rejects control characters and names over 80 characters", () => {
    expect(identityNameSchema.safeParse("A\nB").success).toBe(false);
    expect(identityNameSchema.safeParse("a".repeat(81)).success).toBe(false);
  });
  it("requires a safe revision and forbids owner ids and arbitrary avatar attachment", () => {
    expect(
      identityMutationSchema.safeParse({ revision: 0, displayName: "Анна" })
        .success,
    ).toBe(true);
    expect(
      identityMutationSchema.safeParse({ revision: 1, removeAvatar: true })
        .success,
    ).toBe(true);
    for (const value of [
      { revision: -1, displayName: "Anna" },
      { revision: 1.5, displayName: "Anna" },
      { revision: 1, displayName: "Anna", userId: "other" },
      { revision: 1, avatarAssetId: "other" },
      { revision: 1 },
    ])
      expect(identityMutationSchema.safeParse(value).success).toBe(false);
  });
});
