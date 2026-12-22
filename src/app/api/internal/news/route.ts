import { revalidatePath } from "next/cache";
import { getServerEnv } from "@/lib/env";
import { isPublisherToken } from "@/features/news/github-token";
import { TEAM_POST_BYTES, teamPostSchema } from "@/features/news/team-post";
import { publishTeamPost } from "@/features/news/team-post.server";
import { UploadError } from "@/features/uploads/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

async function readLimited(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > TEAM_POST_BYTES)
    return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > TEAM_POST_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

let publishing = false;
/** Called by .github/workflows/publish-news.yml; see docs/news.md. */
export async function POST(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return json({ error: "unauthorized" }, 401);
  let active = false;
  try {
    const { origin } = new URL(getServerEnv().NEXT_PUBLIC_SITE_URL);
    if (!(await isPublisherToken(token, `${origin}/api/internal/news`)))
      return json({ error: "unauthorized" }, 401);
    if (publishing) return json({ error: "busy" }, 429);
    publishing = active = true;
    const body = await readLimited(request);
    if (body === null) return json({ error: "tooLarge" }, 413);
    let input: unknown;
    try {
      input = JSON.parse(body);
    } catch {
      return json({ error: "invalid" }, 400);
    }
    const post = teamPostSchema.safeParse(input);
    if (!post.success)
      return json(
        {
          error: "invalid",
          issues: post.error.issues.map(
            (issue) => `${issue.path.join(".")} ${issue.message}`,
          ),
        },
        400,
      );
    const status = await publishTeamPost(post.data);
    if (status === "limit") return json({ error: "limit" }, 409);
    if (status === "published") {
      for (const locale of ["ru", "he"]) {
        revalidatePath(`/${locale}/news`);
        revalidatePath(`/${locale}/news/${post.data.id}`);
        revalidatePath(`/${locale}/admin/news`);
      }
      revalidatePath("/sitemap.xml");
    }
    return json({ status, id: post.data.id });
  } catch (error) {
    if (error instanceof UploadError)
      return json({ error: error.code }, error.status);
    console.error("Team news publication failed");
    return json({ error: "unavailable" }, 503);
  } finally {
    if (active) publishing = false;
  }
}
