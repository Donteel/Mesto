import { beforeEach, expect, it, vi } from "vitest";
import sharp from "sharp";

const fixture = vi.hoisted(() => ({
  getUser: vi.fn(),
  rpc: vi.fn(),
  identity: vi.fn(),
  upload: vi.fn(),
  insert: vi.fn(),
  remove: vi.fn(),
  deleteAsset: vi.fn(),
  download: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://mesto.test" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: fixture.getUser },
    rpc: fixture.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: fixture.identity }) }),
    }),
    storage: { from: () => ({ download: fixture.download }) },
  }),
}));
vi.mock("@/features/uploads/storage.server", () => ({
  imageStorageClient: () => ({
    from: () => ({
      insert: fixture.insert,
      delete: () => ({
        eq: () => ({ eq: () => ({ select: fixture.deleteAsset }) }),
      }),
    }),
    storage: {
      from: () => ({ upload: fixture.upload, remove: fixture.remove }),
    },
  }),
}));
import { POST } from "@/app/api/account/avatar/route";
import { GET } from "@/app/api/account/avatar/[id]/route";

const asset = "a6100000-0000-4000-8000-000000000001";
beforeEach(() => {
  vi.clearAllMocks();
  fixture.getUser.mockResolvedValue({
    data: { user: { id: "owner" } },
    error: null,
  });
  fixture.identity.mockResolvedValue({ data: null, error: null });
  fixture.rpc.mockResolvedValue({ data: 1, error: null });
  fixture.upload.mockResolvedValue({ error: null });
  fixture.insert.mockResolvedValue({ error: null });
  fixture.remove.mockResolvedValue({ error: null });
  fixture.deleteAsset.mockResolvedValue({ data: [{ id: asset }], error: null });
});
async function photoRequest({
  revision = "0",
  extra = false,
  invalid = false,
} = {}) {
  const bytes = invalid
    ? Buffer.from("not an image")
    : await sharp({
        create: { width: 800, height: 600, channels: 3, background: "#456789" },
      })
        .jpeg()
        .toBuffer();
  const body = new FormData();
  body.set(
    "file",
    new File([new Uint8Array(bytes)], "photo.jpg", { type: "image/jpeg" }),
  );
  body.set("revision", revision);
  if (extra) body.set("owner_id", "victim");
  return new Request("https://mesto.test/api/account/avatar", {
    method: "POST",
    headers: { origin: "https://mesto.test" },
    body,
  });
}
it("uploads a processed first avatar without a professional profile or saved name", async () => {
  const response = await POST(await photoRequest());
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({ displayName: "", revision: 1 });
  expect(body.avatarUrl).toMatch(/^\/api\/account\/avatar\/[0-9a-f-]+$/);
  expect(fixture.insert.mock.calls[0][0]).toMatchObject({
    owner_id: "owner",
    width: 512,
    height: 512,
  });
  const metadata = await sharp(fixture.upload.mock.calls[0][1]).metadata();
  expect(metadata.format).toBe("webp");
  expect(fixture.rpc).toHaveBeenCalledWith("save_account_identity", {
    expected_revision: 0,
    change_avatar: true,
    target_avatar: body.avatarUrl.split("/").at(-1),
  });
});
it("rejects forged ownership, invalid image bytes and stale revisions without storing files", async () => {
  expect((await POST(await photoRequest({ extra: true }))).status).toBe(400);
  expect((await POST(await photoRequest({ invalid: true }))).status).toBe(415);
  expect((await POST(await photoRequest({ revision: "2" }))).status).toBe(409);
  expect(fixture.upload).not.toHaveBeenCalled();
});
it("discards an uploaded asset if the atomic attachment loses a race", async () => {
  fixture.rpc.mockResolvedValue({ error: { code: "PT409" }, data: null });
  expect((await POST(await photoRequest())).status).toBe(409);
  expect(fixture.deleteAsset).toHaveBeenCalled();
  expect(fixture.remove).toHaveBeenCalled();
});
it("serves private images through the authenticated storage client and respects denied access", async () => {
  fixture.download.mockResolvedValue({
    data: null,
    error: { message: "RLS denied" },
  });
  expect(
    (
      await GET(new Request("https://mesto.test"), {
        params: Promise.resolve({ id: asset }),
      })
    ).status,
  ).toBe(404);
  fixture.download.mockResolvedValue({
    data: new Blob([new Uint8Array([1, 2, 3])]),
    error: null,
  });
  const response = await GET(new Request("https://mesto.test"), {
    params: Promise.resolve({ id: asset }),
  });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(
    new Uint8Array([1, 2, 3]),
  );
});
