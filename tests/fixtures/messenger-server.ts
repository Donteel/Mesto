import { createServer, type Server } from "node:http";
import { createHmac } from "node:crypto";
import { CONSENT_VERSION } from "../../src/features/consent/version";
import type { ProductAttachment } from "../../src/features/products/schema";

export const threadId = "b5000000-0000-4000-8000-000000000001";
export const secondId = "b5000000-0000-4000-8000-000000000002";
export const avatarId = "b8000000-0000-4000-8000-000000000001";
export const userId = "b6000000-0000-4000-8000-000000000001";
const ownerId = "b6000000-0000-4000-8000-000000000002";
const productId = "b7000000-0000-4000-8000-000000000001";
const user = {
  id: userId,
  email: "messenger-fixture@example.test",
  aud: "authenticated",
  role: "authenticated",
  app_metadata: {},
  user_metadata: {},
  created_at: "2026-01-01T00:00:00Z",
};
type Row = {
  id: number;
  body: string;
  sender_id: string;
  created_at: string;
  product: ProductAttachment | null;
};
export const fixture = {
  blocked: false,
  background: "none",
  failBackground: false,
  older: false,
  failSend: false,
  failAfterCommit: false,
  requests: [] as Record<string, unknown>[],
  messages: [] as Row[],
  identity: null as {
    display_name: string;
    avatar_asset_id: string | null;
    revision: number;
  } | null,
  /** Set to make the fixture account a specialist. */
  profile: null as { onboarding_step: number } | null,
  accountPhotos: new Map<string, Buffer>(),
  reset() {
    this.blocked = false;
    this.background = "none";
    this.failBackground = false;
    this.older = false;
    this.failSend = false;
    this.failAfterCommit = false;
    this.requests = [];
    this.identity = null;
    this.profile = null;
    this.accountPhotos.clear();
    this.messages = [
      {
        id: 1,
        body: "Здравствуйте, Анна! Можно записаться на завтра?",
        sender_id: userId,
        created_at: "2026-11-21T10:00:00Z",
        product: null,
      },
      {
        id: 2,
        body: "Здравствуйте! Да, есть время в 14:00 и 16:30. Как вам удобнее?",
        sender_id: ownerId,
        created_at: "2026-11-21T10:02:00Z",
        product: null,
      },
      {
        id: 3,
        body: "В 14:00 будет отлично, спасибо!",
        sender_id: userId,
        created_at: "2026-11-22T10:03:00Z",
        product: null,
      },
      {
        id: 4,
        body: "Договорились. Буду вас ждать!",
        sender_id: ownerId,
        created_at: "2026-11-22T10:04:00Z",
        product: null,
      },
    ];
  },
};

export function fixtureCookie() {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const encode = (data: unknown) =>
    Buffer.from(JSON.stringify(data)).toString("base64url");
  const payload = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: userId, aud: "authenticated", role: "authenticated", exp: expires, iat: expires - 3600 })}`;
  const token = `${payload}.${createHmac("sha256", "isolated-fixture-only").update(payload).digest("base64url")}`;
  return {
    name: "sb-127-auth-token",
    value: `base64-${encode({ access_token: token, refresh_token: "fixture", expires_at: expires, expires_in: 3600, token_type: "bearer", user })}`,
    url: "http://127.0.0.1:3105",
  };
}

export async function startMessengerFixture(): Promise<Server> {
  fixture.reset();
  const server = createServer(async (request, response) => {
    const url = new URL(request.url!, "http://127.0.0.1:54329");
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const rawBody = Buffer.concat(chunks);
    const body =
      chunks.length &&
      request.headers["content-type"]?.includes("application/json")
        ? JSON.parse(Buffer.concat(chunks).toString())
        : {};
    let data: unknown = [];
    let status = 200;
    if (url.pathname === "/auth/v1/user") data = user;
    else if (url.pathname.endsWith("/account_identities"))
      data = fixture.identity;
    else if (url.pathname.endsWith("/rpc/save_account_identity")) {
      const current = fixture.identity ?? {
        display_name: "",
        avatar_asset_id: null,
        revision: 0,
      };
      if (body.expected_revision !== current.revision) {
        status = 409;
        data = { code: "40001", message: "Stale identity" };
      } else {
        fixture.identity = {
          display_name: body.new_display_name ?? current.display_name,
          avatar_asset_id: body.change_avatar
            ? (body.target_avatar ?? null)
            : current.avatar_asset_id,
          revision: current.revision + 1,
        };
        data = fixture.identity.revision;
      }
    } else if (url.pathname.endsWith("/account_avatar_assets")) {
      data =
        request.method === "DELETE"
          ? [{ id: url.searchParams.get("id")?.slice(3) }]
          : null;
    } else if (url.pathname.includes("/account-avatars/")) {
      const object = url.pathname.split("/account-avatars/")[1];
      if (request.method === "POST") {
        fixture.accountPhotos.set(object, rawBody);
        data = { Key: object };
      } else {
        const image = fixture.accountPhotos.get(object);
        response.writeHead(image ? 200 : 404, { "Content-Type": "image/webp" });
        response.end(image ?? "");
        return;
      }
    } else if (url.pathname.endsWith("/chat_threads")) {
      const filter = url.searchParams.get("id");
      const thread = (id: string) => ({
        id,
        customer_id: userId,
        professional_id: ownerId,
        customer_name: "Михаил",
        professional_name: id === secondId ? "Давид Коэн" : "Анна Леви",
        profile_slug: "anna-fixture",
        customer_blocked: fixture.blocked,
        professional_blocked: false,
        customer_read_id: 4,
        professional_read_id: 3,
        customer_background: fixture.background,
        professional_background: "none",
        team: false,
      });
      // The chat list asks for several threads at once: id=in.(a,b). A new
      // profile contact has no existing thread.
      data = filter?.startsWith("in.")
        ? filter.slice(4, -1).split(",").map(thread)
        : filter
          ? thread(filter.replace("eq.", ""))
          : null;
    } else if (url.pathname.endsWith("/chat_messages")) {
      let rows = fixture.messages;
      const cursor = url.searchParams.get("id");
      if (cursor?.startsWith("gt."))
        rows = rows.filter((row) => row.id > Number(cursor.slice(3)));
      else if (cursor?.startsWith("lt."))
        rows = Array.from({ length: 40 }, (_, i) => ({
          id: -40 + i,
          body: `Предыдущее сообщение ${i + 1}`,
          sender_id: ownerId,
          created_at: "2026-11-20T10:00:00Z",
          product: null,
        }));
      else if (fixture.older)
        rows = Array.from({ length: 45 }, (_, i) => ({
          id: i + 1,
          body: `Сообщение ${i + 1}: проверка длинной истории переписки`,
          sender_id: i % 2 ? userId : ownerId,
          created_at: "2026-11-22T10:00:00Z",
          product: null,
        }));
      data = [...rows]
        .sort((a, b) => (cursor?.startsWith("gt.") ? a.id - b.id : b.id - a.id))
        .slice(0, 41);
    } else if (url.pathname.endsWith("/rpc/chat_peer_identities")) {
      data = (body.target_threads ?? []).map((id: string) => ({
        thread_id: id,
        label: id === secondId ? "Давид Коэн" : "Анна Леви",
        avatar_url: id === threadId ? `/api/public-images/${avatarId}` : null,
      }));
    } else if (url.pathname.endsWith("/rpc/chat_peer_avatars")) {
      data = (body.target_threads ?? []).map((id: string) => ({
        thread_id: id,
        asset_id: id === threadId ? avatarId : null,
      }));
    } else if (url.pathname.endsWith("/rpc/list_chat_threads")) {
      data =
        body.page_number === 1
          ? [
              {
                id: threadId,
                label: "Анна Леви",
                last_body: fixture.messages.at(-1)?.body,
                updated_at: "2026-11-22T10:04:00Z",
                unread_count: 2,
                is_professional: false,
                blocked_by_me: fixture.blocked,
                blocked_by_other: false,
              },
              {
                id: secondId,
                label: "Давид Коэн",
                last_body: "Спасибо за обращение. Пришлите размеры комнаты.",
                updated_at: "2026-11-21T12:00:00Z",
                unread_count: 0,
                is_professional: false,
                blocked_by_me: false,
                blocked_by_other: false,
              },
            ]
          : [];
    } else if (url.pathname.endsWith("/rpc/chat_unread_count")) data = 2;
    else if (url.pathname.endsWith("/rpc/send_chat_message")) {
      const previous = fixture.requests.find(
        (item) =>
          item.request_nonce === body.request_nonce &&
          typeof item.resultId === "number",
      );
      fixture.requests.push(body);
      if (previous) data = previous.resultId;
      else if (fixture.failSend) {
        fixture.failSend = false;
        status = 503;
        data = { code: "XX000", message: "fixture unavailable" };
      } else {
        const id = (fixture.messages.at(-1)?.id ?? 0) + 1;
        fixture.messages.push({
          id,
          body: body.message_body,
          sender_id: userId,
          created_at: new Date().toISOString(),
          product: null,
        });
        body.resultId = id;
        data = id;
        if (fixture.failAfterCommit) {
          fixture.failAfterCommit = false;
          status = 503;
          data = { code: "XX000", message: "Response lost after commit" };
        }
      }
    } else if (url.pathname.endsWith("/rpc/set_chat_blocked")) {
      fixture.blocked = body.blocked;
      data = null;
    } else if (url.pathname.endsWith("/rpc/set_chat_background")) {
      if (fixture.failBackground) {
        status = 503;
        data = { code: "XX000", message: "fixture unavailable" };
      } else {
        fixture.background = body.background;
        data = null;
      }
    } else if (url.pathname.endsWith("/rpc/mark_chat_read")) data = null;
    else if (url.pathname.endsWith("/rpc/start_chat")) {
      fixture.requests.push(body);
      data = threadId;
    } else if (url.pathname.endsWith("/published_profiles"))
      data = {
        slug: "anna-fixture",
        display_name: "Анна Леви",
        avatar_asset_id: avatarId,
        theme_color: "#7C3AED",
      };
    else if (url.pathname.endsWith("/profiles")) data = fixture.profile;
    else if (url.pathname.endsWith("/user_consents"))
      data = [{ policy_version: CONSENT_VERSION, granted: true }];
    else if (url.pathname.endsWith("/published_products")) {
      const item = {
        id: productId,
        asset_id: "b7000000-0000-4000-8000-000000000002",
        name: "Керамическая ваза",
        description: "Керамическая ваза ручной работы",
        price_agorot: 18000,
        profile_slug: "anna-fixture",
      };
      data = url.searchParams.get("id")?.startsWith("in.") ? [item] : item;
    }
    response.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    response.end(JSON.stringify(data));
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(54329, "127.0.0.1", resolve);
  });
  return server;
}
