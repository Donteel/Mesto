import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/features/account/data", () => ({
  adoptProviderName: vi.fn(async () => undefined),
}));
vi.mock("@/features/consent/server", () => ({
  consentPath: (_: string, next: string) => next,
  hasCurrentConsent: vi.fn(async () => true),
}));
import { afterGoogleSignIn } from "@/features/auth/after-google";

const updateUser = vi.fn(async () => ({ error: null }));
const client = {
  auth: { updateUser },
  from: () => ({
    select: () => ({
      eq: () => ({ maybeSingle: async () => ({ data: null }) }),
    }),
  }),
  rpc: vi.fn(),
} as never;
const user = (locale?: string) =>
  ({ id: "u", user_metadata: locale ? { locale } : {} }) as never;

beforeEach(() => updateUser.mockClear());

it("stores the sign-in page language when Google brings none or its own", async () => {
  for (const google of [undefined, "en", "iw"]) {
    updateUser.mockClear();
    await afterGoogleSignIn(client, user(google), "/he", "he", null);
    expect(updateUser).toHaveBeenCalledWith({ data: { locale: "he" } });
  }
});

it("keeps a language the account already chose on the site", async () => {
  await afterGoogleSignIn(client, user("ru"), "/he", "he", null);
  expect(updateUser).not.toHaveBeenCalled();
});
