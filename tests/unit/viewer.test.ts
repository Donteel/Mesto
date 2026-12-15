import { beforeEach, expect, it, vi } from "vitest";

const { getUser, profile } = vi.hoisted(() => ({
  getUser: vi.fn(),
  profile: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from: () => ({
      select: () => ({
        eq: () => ({ limit: () => ({ maybeSingle: profile }) }),
      }),
    }),
  }),
}));
import { viewerKind } from "../../src/features/auth/viewer";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
});

it("treats visitors without a session as guests", async () => {
  getUser.mockResolvedValue({ data: { user: null } });
  expect(await viewerKind()).toBe("guest");
});

it("tells a signed-in account without a page from a specialist", async () => {
  getUser.mockResolvedValue({
    data: { user: { id: "u1", is_anonymous: false } },
  });
  profile.mockResolvedValue({ data: null });
  expect(await viewerKind()).toBe("member");
  profile.mockResolvedValue({ data: { id: "p1" } });
  expect(await viewerKind()).toBe("specialist");
});
