import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { runChatEmails } from "@/features/messages/email.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("processes the real Supabase HTTP contract and sends only to the claimed recipient", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://mesto.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://database.test");
  vi.stubEnv(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "sb_publishable_test_key_12345",
  );
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_server_only");
  vi.stubEnv("RESEND_API_KEY", "re_server_only");
  vi.stubEnv("CHAT_EMAIL_FROM", "notify@mesto.test");
  const job = {
    job_id: "e0000000-0000-4000-8000-000000000001",
    claim_token: "e0000000-0000-4000-8000-000000000002",
    thread_id: "e0000000-0000-4000-8000-000000000003",
    recipient_email: "owner@mesto.test",
    locale: "ru",
    customer_name: "Client",
  };
  let claimed = false;
  let acknowledged = false;
  let recipient: unknown;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/claim_chat_email")) {
      expect(new Headers(init.headers).get("apikey")).toBe(
        "sb_secret_server_only",
      );
      if (claimed) return Response.json([]);
      claimed = true;
      return Response.json([job]);
    }
    if (path.endsWith("/chat_email_is_current")) {
      expect(JSON.parse(init.body as string)).toEqual({
        job_id: job.job_id,
        claim_token: job.claim_token,
      });
      return Response.json(true);
    }
    if (path.endsWith("/prepare_chat_email")) {
      const payload = JSON.parse(init.body as string);
      expect(payload.claim_token).toBe(job.claim_token);
      return Response.json(payload.frozen_payload);
    }
    if (url === "https://api.resend.com/emails") {
      const body = JSON.parse(init.body as string);
      recipient = body.to;
      expect(body.text).toContain(`/ru/messages/${job.thread_id}`);
      return Response.json({ id: "accepted-email" });
    }
    if (path.endsWith("/finish_chat_email")) {
      expect(JSON.parse(init.body as string)).toEqual({
        job_id: job.job_id,
        claim_token: job.claim_token,
        delivered: true,
      });
      acknowledged = true;
      return new Response(null, { status: 204 });
    }
    throw new Error("Unexpected request");
  });
  expect(await runChatEmails()).toEqual({ sent: 1, failed: 0, skipped: 0 });
  expect(recipient).toEqual(["owner@mesto.test"]);
  expect(acknowledged).toBe(true);
});
it("does not claim work if provider configuration is incomplete", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  let requests = 0;
  vi.stubGlobal("fetch", async () => {
    requests++;
    return Response.json([]);
  });
  await expect(runChatEmails()).rejects.toThrow("Chat email is not configured");
  expect(requests).toBe(0);
});
