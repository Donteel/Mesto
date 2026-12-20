import { describe, expect, it } from "vitest";
import { authSchema } from "../../src/features/auth/schema";
import { authDestination } from "../../src/features/auth/redirect";

describe("authentication validation", () => {
  it("normalizes email and preserves password whitespace", () => {
    const result = authSchema("register").parse({
      email: " anna@example.com ",
      password: "  long-password  ",
    });
    expect(result.email).toBe("anna@example.com");
    expect(result.password).toBe("  long-password  ");
  });
  it("does not impose signup minimum on existing login passwords", () => {
    expect(
      authSchema("login").safeParse({ email: "a@example.com", password: "old" })
        .success,
    ).toBe(true);
  });
  it.each(["short", "א".repeat(40), "a".repeat(73)])(
    "rejects invalid new passwords",
    (password) => {
      expect(
        authSchema("reset").safeParse({ password, confirmPassword: password })
          .success,
      ).toBe(false);
    },
  );
  it("rejects mismatched confirmation of a new password", () => {
    expect(
      authSchema("reset").safeParse({
        password: "long-password",
        confirmPassword: "other-password",
      }).success,
    ).toBe(false);
  });
  it("registers with a single password field", () => {
    expect(
      authSchema("register").safeParse({
        email: "a@example.com",
        password: "long-password",
      }).success,
    ).toBe(true);
  });
  it("recovery request only requires an email", () => {
    expect(
      authSchema("forgot").safeParse({ email: "a@example.com" }).success,
    ).toBe(true);
    expect(authSchema("forgot").safeParse({ email: "invalid" }).success).toBe(
      false,
    );
  });
});

describe("callback destinations", () => {
  it("preserves the explicit news administration destination without accepting role flags or other locales", () => {
    for (const locale of ["ru", "he"] as const) {
      for (const destination of [
        `/${locale}/admin/news`,
        `/${locale}/admin/news/new`,
      ])
        expect(authDestination(destination, locale)).toBe(destination);
      expect(
        authDestination(`/${locale}/admin/news/new?role=admin`, locale),
      ).toBe(`/${locale}`);
    }
    expect(authDestination("/he/admin/news/new", "ru")).toBe("/ru");
  });
  it("returns to any admin page after sign-in, never with a query", () => {
    expect(authDestination("/ru/admin/feed", "ru")).toBe("/ru/admin/feed");
    expect(authDestination("/he/admin", "he")).toBe("/he/admin");
    expect(authDestination("/ru/admin/feed?x=1", "ru")).toBe("/ru");
    expect(authDestination("/ru/admin/../dashboard", "ru")).toBe("/ru");
  });
  it.each([
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/ru/%2f%2fevil.test",
    "/ru/dashboard?next=https://evil.test",
    "/he/dashboard",
    null,
  ])("rejects external, encoded and unrelated destinations: %s", (value) => {
    expect(authDestination(value, "ru")).toBe("/ru");
  });
  it("accepts the matching recovery page", () => {
    expect(authDestination("/he/reset-password", "he")).toBe(
      "/he/reset-password",
    );
  });
  it("allows only fixed onboarding and catalog destinations", () => {
    expect(authDestination("/ru/dashboard/profile", "ru")).toBe(
      "/ru/dashboard/profile",
    );
    expect(authDestination("/he", "he")).toBe("/he");
    expect(authDestination("/ru/dashboard/profile?role=admin", "ru")).toBe(
      "/ru",
    );
  });
});
