import { generateKeyPairSync, sign } from "node:crypto";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const storage = vi.hoisted(() => ({
  known: null as { id: string } | null,
  rpc: vi.fn(),
  upload: vi.fn(async () => ({ error: null })),
  remove: vi.fn(async () => ({ error: null })),
}));
vi.mock("@/features/uploads/storage.server", () => ({
  imageStorageClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: storage.known, error: null }),
        }),
      }),
    }),
    rpc: storage.rpc,
    storage: {
      from: () => ({ upload: storage.upload, remove: storage.remove }),
    },
  }),
}));
import { isPublisherToken } from "@/features/news/github-token";
import { teamPostDocument, teamPostSchema } from "@/features/news/team-post";
import { newsCover, newsLead } from "@/features/news/feed";
import { publishTeamPost } from "@/features/news/team-post.server";
import { POST } from "@/app/api/internal/news/route";

const audience = "https://mesto.test/api/internal/news";
const now = Date.parse("2026-12-23T08:00:00Z");
const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...keys.publicKey.export({ format: "jwk" }), kid: "key-1" };
const load = async () => [jwk];
const good = {
  iss: "https://token.actions.githubusercontent.com",
  aud: audience,
  exp: now / 1000 + 300,
  nbf: now / 1000 - 10,
  repository_id: "1438504908",
  ref: "refs/heads/main",
  event_name: "workflow_dispatch",
  job_workflow_ref:
    "Donteel/Mesto/.github/workflows/publish-news.yml@refs/heads/main",
};
function token(
  claims: Record<string, unknown> = {},
  header: Record<string, unknown> = {},
  key = keys.privateKey,
) {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const head = `${encode({ alg: "RS256", kid: "key-1", ...header })}.${encode({ ...good, ...claims })}`;
  return `${head}.${sign("RSA-SHA256", Buffer.from(head), key).toString("base64url")}`;
}
const check = (value: string) => isPublisherToken(value, audience, now, load);

describe("publisher identity", () => {
  it("accepts the publish workflow from main", async () => {
    expect(await check(token())).toBe(true);
  });
  it.each([
    ["another issuer", { iss: "https://example.com" }],
    ["another audience", { aud: "https://github.com/Donteel" }],
    ["an expired token", { exp: now / 1000 - 120 }],
    ["a token from the future", { nbf: now / 1000 + 120 }],
    ["another repository", { repository_id: "1" }],
    ["another branch", { ref: "refs/heads/claude/x" }],
    ["a pull request", { event_name: "pull_request" }],
    [
      "another workflow",
      {
        job_workflow_ref:
          "Donteel/Mesto/.github/workflows/ci.yml@refs/heads/main",
      },
    ],
    [
      "a changed workflow in a branch",
      {
        job_workflow_ref:
          "Donteel/Mesto/.github/workflows/publish-news.yml@refs/heads/x@refs/heads/main2",
      },
    ],
  ])("refuses %s", async (_name, claims) => {
    expect(await check(token(claims))).toBe(false);
  });
  it("refuses a foreign signature, an unknown key and unsigned tokens", async () => {
    const foreign = generateKeyPairSync("rsa", { modulusLength: 2048 });
    expect(await check(token({}, {}, foreign.privateKey))).toBe(false);
    expect(await check(token({}, { kid: "key-2" }))).toBe(false);
    expect(await check(token({}, { alg: "none" }))).toBe(false);
    const [head, , signature] = token({ ref: "refs/heads/x" }).split(".");
    expect(await check(`${head}.${token().split(".")[1]}.${signature}`)).toBe(
      false,
    );
    for (const broken of ["", "a.b", "a.b.c", "x".repeat(9000)])
      expect(await check(broken)).toBe(false);
  });
});

const paragraph = (text: string) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const version = (text: string) => ({
  title: text,
  content: [paragraph(text)],
  image: { alt: "Рулетка", jpeg: "/9j/" },
});
const post = {
  id: "f1000000-0000-4000-8000-000000000001",
  ru: version("Привет"),
  he: version("שלום"),
};

describe("team post", () => {
  it("puts the picture above the text and into the feed card", () => {
    const parsed = teamPostSchema.parse(post);
    const image = {
      id: "f2000000-0000-4000-8000-000000000001",
      width: 1600,
      height: 900,
    };
    const document = teamPostDocument(parsed.ru, image);
    expect(newsCover(document)).toEqual({ ...image, alt: "Рулетка" });
    expect(newsLead(document, "")).toBe("Привет");
  });
  it("needs both languages, plain content and a described picture", () => {
    for (const bad of [
      { ...post, he: undefined },
      { ...post, id: "1" },
      { ...post, he: { ...post.he, title: " " } },
      { ...post, ru: { ...post.ru, content: [{ type: "script" }] } },
      { ...post, ru: { ...post.ru, content: [{ type: "paragraph" }] } },
      { ...post, ru: { ...post.ru, image: { alt: "", jpeg: "/9j/" } } },
      { ...post, extra: true },
    ])
      expect(teamPostSchema.safeParse(bad).success).toBe(false);
  });
});

describe("publishing", () => {
  beforeEach(() => {
    storage.known = null;
    vi.clearAllMocks();
  });
  const ready = async () => {
    const jpeg = await sharp({
      create: { width: 1600, height: 900, channels: 3, background: "#d5e4ee" },
    })
      .jpeg()
      .toBuffer();
    const image = { alt: "Рулетка", jpeg: jpeg.toString("base64") };
    return teamPostSchema.parse({
      ...post,
      ru: { ...post.ru, image },
      he: { ...post.he, image },
    });
  };
  it("stores both pictures and keeps them", async () => {
    storage.rpc.mockResolvedValue({ data: true, error: null });
    expect(await publishTeamPost(await ready())).toBe("published");
    expect(storage.upload).toHaveBeenCalledTimes(2);
    expect(storage.remove).not.toHaveBeenCalled();
    const args = storage.rpc.mock.calls[0][1];
    expect(args.images).toHaveLength(2);
    expect(newsCover(args.news_document_he)).toMatchObject({
      id: args.images[1].id,
      width: 1600,
      height: 900,
    });
  });
  it("does nothing for a post the site already has", async () => {
    storage.known = { id: post.id };
    expect(await publishTeamPost(await ready())).toBe("exists");
    expect(storage.upload).not.toHaveBeenCalled();
  });
  it("removes the pictures when the database refuses the post", async () => {
    storage.rpc.mockResolvedValue({ data: null, error: { code: "PT429" } });
    expect(await publishTeamPost(await ready())).toBe("limit");
    storage.rpc.mockResolvedValue({ data: null, error: { code: "23514" } });
    await expect(publishTeamPost(await ready())).rejects.toThrow();
    expect(storage.remove).toHaveBeenCalledTimes(2);
  });
  it("keeps the pictures when the reply was lost", async () => {
    storage.rpc.mockResolvedValue({ data: null, error: { code: "" } });
    await expect(publishTeamPost(await ready())).rejects.toThrow();
    expect(storage.remove).not.toHaveBeenCalled();
  });
});

it("turns strangers away before reading the post", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://mesto.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.mesto.test");
  vi.stubEnv(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "sb_publishable_test_key_1234567890",
  );
  const fetched = vi.spyOn(globalThis, "fetch");
  for (const authorization of [undefined, "Bearer wrong", "Basic x"]) {
    const response = await POST(
      new Request(audience, {
        method: "POST",
        headers: authorization ? { Authorization: authorization } : {},
        body: "{}",
      }),
    );
    expect(response.status).toBe(401);
  }
  expect(fetched).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
});
