import { expect, it } from "vitest";
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { profileSaveError } from "../../src/features/profiles/save-error";

it("distinguishes an old deployment's action from connection failures", () => {
  expect(
    profileSaveError(new UnrecognizedActionError("Action not found")),
  ).toEqual({
    status: "error",
    error: "outdated",
  });
  expect(profileSaveError(new TypeError("Failed to fetch"))).toEqual({
    status: "error",
    error: "unavailable",
  });
  // A server/database error with similar text must not trigger a refresh path.
  expect(profileSaveError(new Error("Action not found"))).toEqual({
    status: "error",
    error: "unavailable",
  });
});

it("preserves Next.js redirect control flow for expired sessions", () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
    digest: "NEXT_REDIRECT;replace;/ru/login;307;",
  });
  expect(() => profileSaveError(redirect)).toThrow(redirect);
});
