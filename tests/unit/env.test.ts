import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "../../src/lib/env-schema";

const valid = {
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test-only-12345678",
};

describe("environment validation", () => {
  it("refuses secret keys in the public key variable", () => {
    expect(() =>
      parsePublicEnv({
        ...valid,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_do-not-publish",
      }),
    ).toThrow("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  });
  it("accepts complete HTTP configuration", () => {
    expect(parsePublicEnv(valid)).toEqual(valid);
  });
  it("rejects missing configuration", () => {
    expect(() => parsePublicEnv({})).toThrow("Invalid environment variables");
  });
  it("rejects non-HTTP URLs", () => {
    expect(() =>
      parsePublicEnv({ ...valid, NEXT_PUBLIC_SUPABASE_URL: "file:///private" }),
    ).toThrow("NEXT_PUBLIC_SUPABASE_URL");
  });
  it("rejects blank keys without exposing values", () => {
    expect(() =>
      parsePublicEnv({ ...valid, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "  " }),
    ).toThrow("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  });
  it("does not reveal invalid input in errors", () => {
    expect(() =>
      parsePublicEnv({
        ...valid,
        NEXT_PUBLIC_SUPABASE_URL: "private-secret-value",
      }),
    ).toThrow(/^Invalid environment variables: NEXT_PUBLIC_SUPABASE_URL$/);
  });
});
