import { beforeEach, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  getUser: vi.fn(),
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: fixture.getUser },
    rpc: fixture.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: fixture.maybeSingle }) }),
    }),
  }),
}));
vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://mesto.test" }),
}));
import { POST } from "@/app/api/account/identity/route";

const request = (body: unknown, origin = "https://mesto.test") =>
  new Request("https://mesto.test/api/account/identity", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.clearAllMocks();
  fixture.getUser.mockResolvedValue({
    data: { user: { id: "owner", is_anonymous: false } },
    error: null,
  });
  fixture.maybeSingle.mockResolvedValue({ data: null, error: null });
  fixture.rpc.mockResolvedValue({ data: 1, error: null });
});
it("saves a first name for the authenticated owner without creating a professional profile", async () => {
  const response = await POST(request({ revision: 0, displayName: " Анна " }));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    displayName: "Анна",
    avatarUrl: null,
    revision: 1,
  });
  expect(fixture.rpc).toHaveBeenCalledWith("save_account_identity", {
    expected_revision: 0,
    new_display_name: "Анна",
  });
});
it("rejects foreign origins, owner overrides, and invalid names before mutation", async () => {
  expect(
    (
      await POST(
        request({ revision: 0, displayName: "Anna" }, "https://evil.test"),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await POST(
        request({ revision: 0, displayName: "Anna", userId: "victim" }),
      )
    ).status,
  ).toBe(400);
  expect(
    (await POST(request({ revision: 0, displayName: "A\nB" }))).status,
  ).toBe(400);
  expect(fixture.rpc).not.toHaveBeenCalled();
});
it("rejects guests and anonymous auth sessions", async () => {
  fixture.getUser.mockResolvedValue({ data: { user: null }, error: null });
  expect(
    (await POST(request({ revision: 0, displayName: "Anna" }))).status,
  ).toBe(401);
  fixture.getUser.mockResolvedValue({
    data: { user: { id: "guest", is_anonymous: true } },
    error: null,
  });
  expect(
    (await POST(request({ revision: 0, displayName: "Anna" }))).status,
  ).toBe(401);
  expect(fixture.rpc).not.toHaveBeenCalled();
});
it("returns a conflict for a stale tab instead of overwriting newer data", async () => {
  fixture.rpc.mockResolvedValue({ data: null, error: { code: "PT409" } });
  const response = await POST(request({ revision: 0, displayName: "Old" }));
  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({ error: "conflict" });
});
