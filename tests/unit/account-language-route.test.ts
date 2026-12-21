import { beforeEach, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  getUser: vi.fn(),
  updateUser: vi.fn(),
  cookie: undefined as string | undefined,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "mesto-locale" && fixture.cookie
        ? { value: fixture.cookie }
        : undefined,
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: fixture.getUser, updateUser: fixture.updateUser },
  }),
}));
vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://mesto.test" }),
}));
import { POST } from "@/app/api/account/language/route";

const request = (origin = "https://mesto.test") =>
  new Request("https://mesto.test/api/account/language", {
    method: "POST",
    headers: { origin },
  });
const signedIn = (locale?: string) =>
  fixture.getUser.mockResolvedValue({
    data: {
      user: { id: "u", is_anonymous: false, user_metadata: { locale } },
    },
    error: null,
  });
beforeEach(() => {
  vi.clearAllMocks();
  fixture.cookie = "he";
  fixture.updateUser.mockResolvedValue({ error: null });
});

it("makes the picked site language the account language", async () => {
  signedIn("ru");
  expect((await POST(request())).status).toBe(200);
  expect(fixture.updateUser).toHaveBeenCalledWith({ data: { locale: "he" } });
});

it("leaves an account already in that language untouched", async () => {
  signedIn("he");
  expect((await POST(request())).status).toBe(200);
  expect(fixture.updateUser).not.toHaveBeenCalled();
});

it("ignores guests, foreign origins and unknown languages", async () => {
  fixture.getUser.mockResolvedValue({ data: { user: null }, error: null });
  expect((await POST(request())).status).toBe(200);
  expect((await POST(request("https://evil.test"))).status).toBe(403);
  fixture.cookie = "en";
  signedIn("ru");
  expect((await POST(request())).status).toBe(400);
  expect(fixture.updateUser).not.toHaveBeenCalled();
});
