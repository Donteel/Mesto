import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const run = vi.hoisted(() =>
  vi.fn(async () => ({ sent: 1, failed: 0, skipped: 0 })),
);
const runQuestions = vi.hoisted(() =>
  vi.fn(async () => ({ sent: 0, failed: 0 })),
);
vi.mock("@/features/messages/email.server", () => ({ runChatEmails: run }));
vi.mock("@/features/questions/question-email.server", () => ({
  runQuestionEmails: runQuestions,
}));
vi.mock("@/features/reviews/email.server", () => ({
  runReviewEmails: vi.fn(async () => ({ sent: 0, failed: 0 })),
}));
import { POST } from "@/app/api/internal/chat-email/route";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("denies missing, short and wrong worker secrets before accessing the queue", async () => {
  for (const secret of ["", "short", "a".repeat(32)]) {
    vi.stubEnv("CHAT_EMAIL_CRON_SECRET", secret);
    const response = await POST(
      new Request("https://mesto.test/api/internal/chat-email", {
        method: "POST",
        headers: { Authorization: "Bearer wrong" },
      }),
    );
    expect(response.status).toBe(secret.length < 32 ? 503 : 401);
  }
  expect(run).not.toHaveBeenCalled();
  expect(runQuestions).not.toHaveBeenCalled();
});
it("runs authorized work without exposing job data or caching the response", async () => {
  vi.stubEnv("CHAT_EMAIL_CRON_SECRET", "a".repeat(32));
  const response = await POST(
    new Request("https://mesto.test/api/internal/chat-email", {
      method: "POST",
      headers: { Authorization: `Bearer ${"a".repeat(32)}` },
    }),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual({
    sent: 1,
    failed: 0,
    skipped: 0,
    questions: { sent: 0, failed: 0 },
    reviews: { sent: 0, failed: 0 },
  });
});
it("keeps sending chat emails when question emails fail", async () => {
  vi.stubEnv("CHAT_EMAIL_CRON_SECRET", "a".repeat(32));
  runQuestions.mockRejectedValueOnce(new Error("asker@mesto.test"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await POST(
      new Request("https://mesto.test/api/internal/chat-email", {
        method: "POST",
        headers: { Authorization: `Bearer ${"a".repeat(32)}` },
      }),
    );
    expect(response.status).toBe(200);
    expect(run).toHaveBeenCalledOnce();
    expect((await response.json()).questions).toBeNull();
    expect(log.mock.calls.flat().join(" ")).not.toContain("asker@");
  } finally {
    log.mockRestore();
  }
});
it("reports infrastructure failure without exposing secrets", async () => {
  vi.stubEnv("CHAT_EMAIL_CRON_SECRET", "a".repeat(32));
  run.mockRejectedValueOnce(new Error("private-key-and-email"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await POST(
      new Request("https://mesto.test/api/internal/chat-email", {
        method: "POST",
        headers: { Authorization: `Bearer ${"a".repeat(32)}` },
      }),
    );
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private-key");
    expect(log.mock.calls.flat().join(" ")).not.toContain("private-key");
  } finally {
    log.mockRestore();
  }
});
