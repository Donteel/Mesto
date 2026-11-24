import { describe, expect, it } from "vitest";
import {
  chatEmailConfig,
  renderChatEmail,
  sendChatEmail,
  processChatEmails,
  type ChatEmailJob,
} from "@/features/messages/email";

const job: ChatEmailJob = {
  job_id: "e0000000-0000-4000-8000-000000000001",
  claim_token: "e0000000-0000-4000-8000-000000000002",
  thread_id: "e0000000-0000-4000-8000-000000000003",
  recipient_email: "owner@mesto.test",
  locale: "ru",
  customer_name: '<img src=x onerror="bad()">',
};
const config = {
  apiKey: "re_test_key",
  from: "notifications@mesto.test",
  siteUrl: "https://mesto.test",
};
describe("chat email", () => {
  it("renders Russian email with escaped name and a trusted conversation link", () => {
    const email = renderChatEmail(job, config);
    expect(email.subject).toBe("Вам написали в Mesto");
    expect(email.html).toContain("&lt;img");
    expect(email.html).not.toContain("<img src=x");
    expect(email.text).toContain(
      `https://mesto.test/ru/messages/${job.thread_id}`,
    );
    expect(email.to).toEqual(["owner@mesto.test"]);
    expect(email.html).toContain("Открыть переписку");
  });
  it("renders Hebrew RTL and keeps the conversation when logging in", () => {
    const email = renderChatEmail({ ...job, locale: "he" }, config);
    expect(email.html).toContain('dir="rtl"');
    expect(email.subject).toBe("קיבלתם הודעה ב-Mesto");
    expect(email.text).toContain(`/he/messages/${job.thread_id}`);
  });
  it("rejects invalid targets and insecure configuration before sending", () => {
    expect(() =>
      renderChatEmail({ ...job, thread_id: "//evil.test" }, config),
    ).toThrow();
    expect(() => chatEmailConfig({})).toThrow();
    expect(() =>
      chatEmailConfig({
        RESEND_API_KEY: "re_test_key",
        CHAT_EMAIL_FROM: "owner@mesto.test\r\nBcc:x@evil.test",
        NEXT_PUBLIC_SITE_URL: "https://mesto.test",
      }),
    ).toThrow();
  });
  it("uses the same idempotency key and payload across leases", async () => {
    const requests: RequestInit[] = [];
    const transport: typeof fetch = async (url, init) => {
      expect(url).toBe("https://api.resend.com/emails");
      requests.push(init!);
      return Response.json({ id: "email-1" });
    };
    await sendChatEmail(job, config, transport);
    await sendChatEmail(
      { ...job, claim_token: "different-lease" },
      config,
      transport,
    );
    expect(requests[0].body).toBe(requests[1].body);
    expect(new Headers(requests[0].headers).get("Idempotency-Key")).toBe(
      `chat-email/${job.job_id}`,
    );
    expect(new Headers(requests[1].headers).get("Idempotency-Key")).toBe(
      `chat-email/${job.job_id}`,
    );
  });
  it("treats provider failures and malformed success as failures without leaking their body", async () => {
    for (const response of [
      Response.json({ error: "private data" }, { status: 429 }),
      Response.json({}),
    ]) {
      await expect(
        sendChatEmail(job, config, async () => response),
      ).rejects.toThrow("Chat email delivery failed");
    }
  });
  it("replays persisted provider JSON after sender, site and template change", async () => {
    const provider_payload = {
      from: "Old Mesto <old@mesto.test>",
      to: ["owner@mesto.test"],
      subject: "Original subject",
      text: "Original text",
      html: "<p>Original template</p>",
    };
    let body: unknown;
    await sendChatEmail(
      { ...job, provider_payload },
      { ...config, from: "new@mesto.test", siteUrl: "https://new.test" },
      async (_url, init) => {
        body = JSON.parse(init!.body as string);
        return Response.json({ id: "accepted-original" });
      },
    );
    expect(body).toEqual(provider_payload);
  });
  it("records successful delivery and stops when the queue is empty", async () => {
    let pending = true;
    let delivered = false;
    const result = await processChatEmails({
      claim: async () => (pending ? job : null),
      isCurrent: async () => true,
      send: async () => {},
      finish: async (_job, success) => {
        delivered = success;
        pending = false;
      },
    });
    expect(delivered).toBe(true);
    expect(result).toEqual({ sent: 1, failed: 0, skipped: 0 });
  });
  it("does not send a job read after claiming and leaves failures retryable", async () => {
    for (const current of [true, false]) {
      let pending = true;
      let delivered: boolean | undefined;
      let sent = false;
      const result = await processChatEmails({
        claim: async () => (pending ? job : null),
        isCurrent: async () => current,
        send: async () => {
          sent = true;
          throw new Error("network unavailable");
        },
        finish: async (_job, success) => {
          delivered = success;
          pending = false;
        },
      });
      expect(delivered).toBe(false);
      expect(sent).toBe(current);
      expect(result).toEqual({
        sent: 0,
        failed: current ? 1 : 0,
        skipped: current ? 0 : 1,
      });
    }
  });
  it("bounds each processing request", async () => {
    let delivered = 0;
    const result = await processChatEmails({
      claim: async () => job,
      isCurrent: async () => true,
      send: async () => {},
      finish: async () => {
        delivered++;
      },
    });
    expect(delivered).toBe(10);
    expect(result.sent).toBe(10);
  });
});
