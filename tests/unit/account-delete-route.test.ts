import { beforeEach, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  getUser: vi.fn(),
  signOut: vi.fn(),
  role: vi.fn(),
  deleteUser: vi.fn(),
  rpc: vi.fn(),
  remove: vi.fn(),
  rows: {} as Record<string, unknown[]>,
  removedFrom: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: fixture.getUser, signOut: fixture.signOut },
  }),
}));
vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://mesto.test" }),
}));
vi.mock("@/features/uploads/storage.server", () => ({
  imageStorageClient: () => ({
    from: (table: string) => {
      const result = { data: fixture.rows[table] ?? [], error: null };
      const query = {
        eq: () =>
          table === "account_roles"
            ? { maybeSingle: fixture.role }
            : Promise.resolve(result),
        in: () => Promise.resolve(result),
      };
      return { select: () => query };
    },
    rpc: fixture.rpc,
    auth: { admin: { deleteUser: fixture.deleteUser } },
    storage: {
      from: (bucket: string) => ({
        remove: (paths: string[]) => {
          fixture.removedFrom.push(`${bucket}:${paths.join(",")}`);
          return fixture.remove(paths);
        },
      }),
    },
  }),
}));
import { POST } from "@/app/api/account/delete/route";

const request = (body: unknown, origin = "https://mesto.test") =>
  new Request("https://mesto.test/api/account/delete", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.clearAllMocks();
  fixture.removedFrom = [];
  fixture.rows = {
    account_avatar_assets: [{ id: "a1" }],
    profiles: [{ id: "p1" }],
    profile_assets: [{ object_path: "i1.webp" }],
    work_assets: [{ id: "w1", object_path: "w1.mp4", kind: "video" }],
    product_assets: [{ object_path: "g1.webp" }],
  };
  fixture.getUser.mockResolvedValue({
    data: { user: { id: "owner", is_anonymous: false } },
    error: null,
  });
  fixture.role.mockResolvedValue({ data: null, error: null });
  fixture.deleteUser.mockResolvedValue({ data: {}, error: null });
  fixture.rpc.mockResolvedValue({ data: null, error: null });
  fixture.remove.mockResolvedValue({ data: [], error: null });
  fixture.signOut.mockResolvedValue({ error: null });
});
it("deletes the signed-in account, then its uploaded files, then signs out", async () => {
  const response = await POST(request({ confirm: true }));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ deleted: true });
  expect(fixture.rpc).toHaveBeenCalledWith("prepare_account_deletion", {
    target: "owner",
  });
  expect(fixture.deleteUser).toHaveBeenCalledWith("owner");
  expect(fixture.removedFrom.sort()).toEqual([
    "account-avatars:a1.webp",
    "profile-images:i1.webp",
    "profile-products:g1.webp",
    "profile-works:w1.mp4,w1-poster.webp",
  ]);
  expect(fixture.signOut).toHaveBeenCalledWith({ scope: "local" });
});
it("requires the same origin, a session and an explicit confirmation", async () => {
  expect(
    (await POST(request({ confirm: true }, "https://evil.test"))).status,
  ).toBe(403);
  expect((await POST(request({ confirm: "yes" }))).status).toBe(400);
  expect((await POST(request({}))).status).toBe(400);
  fixture.getUser.mockResolvedValue({ data: { user: null }, error: null });
  expect((await POST(request({ confirm: true }))).status).toBe(401);
  fixture.getUser.mockResolvedValue({
    data: { user: { id: "guest", is_anonymous: true } },
    error: null,
  });
  expect((await POST(request({ confirm: true }))).status).toBe(401);
  expect(fixture.deleteUser).not.toHaveBeenCalled();
});
it("refuses to delete an administrator account", async () => {
  fixture.role.mockResolvedValue({ data: { role: "admin" }, error: null });
  const response = await POST(request({ confirm: true }));
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({ error: "admin" });
  expect(fixture.deleteUser).not.toHaveBeenCalled();
});
it("keeps files and the session when Auth refuses the deletion", async () => {
  fixture.deleteUser.mockResolvedValue({ data: null, error: { status: 500 } });
  expect((await POST(request({ confirm: true }))).status).toBe(503);
  expect(fixture.removedFrom).toEqual([]);
  expect(fixture.signOut).not.toHaveBeenCalled();
});
