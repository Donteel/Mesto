import { expect, it, vi } from "vitest";
import {
  processProfileReminders,
  reminderConfig,
  renderProfileReminder,
  sendProfileReminder,
  type ProfileReminderJob,
} from "@/features/profile-reminders/email";

const base = {
  RESEND_API_KEY: "re_test_key_123",
  CHAT_EMAIL_FROM: "hello@mesto.test",
  NEXT_PUBLIC_SITE_URL: "https://mesto.test",
};
const job: ProfileReminderJob = {
  job_id: "a9000000-0000-4000-8000-000000000001",
  claim_token: "c9000000-0000-4000-8000-000000000001",
  recipient_email: "anna@mesto.test",
  locale: "ru",
  name: "<b>Анна</b>",
};

it("stays off unless explicitly enabled and uses safe defaults", () => {
  expect(reminderConfig(base)).toBeNull();
  expect(
    reminderConfig({ ...base, PROFILE_REMINDERS_ENABLED: "1" }),
  ).toBeNull();
  expect(
    reminderConfig({
      ...base,
      PROFILE_REMINDERS_ENABLED: "true",
      PROFILE_REMINDERS_MIN_AGE_DAYS: "",
      PROFILE_REMINDERS_DAILY_LIMIT: "",
    }),
  ).toMatchObject({ minAgeDays: 2, dailyLimit: 50 });
  expect(() => reminderConfig({ PROFILE_REMINDERS_ENABLED: "true" })).toThrow();
  expect(() =>
    reminderConfig({
      ...base,
      PROFILE_REMINDERS_ENABLED: "true",
      PROFILE_REMINDERS_DAILY_LIMIT: "0",
    }),
  ).toThrow();
});

it("renders a Russian letter with an escaped name and a dashboard link", () => {
  const mail = renderProfileReminder(job, {
    from: "hello@mesto.test",
    siteUrl: "https://mesto.test",
  });
  expect(mail.to).toEqual(["anna@mesto.test"]);
  expect(mail.subject).toContain("ещё не видна");
  expect(mail.html).toContain('lang="ru" dir="ltr"');
  expect(mail.html).toContain("&lt;b&gt;Анна&lt;/b&gt;");
  expect(mail.html).not.toContain("<b>Анна");
  expect(mail.html).toContain('href="https://mesto.test/ru/dashboard"');
  expect(mail.html).toContain('src="https://mesto.test/email/mesto-logo.png"');
  expect(mail.text).toContain(
    "Завершить страницу: https://mesto.test/ru/dashboard",
  );
  expect(mail.text).not.toContain("разовое напоминание");
});

it("renders Hebrew right-to-left and greets without a name", () => {
  const mail = renderProfileReminder(
    { ...job, locale: "he", name: "  " },
    { from: "hello@mesto.test", siteUrl: "https://mesto.test" },
  );
  expect(mail.html).toContain('lang="he" dir="rtl"');
  expect(mail.text.startsWith("שלום,")).toBe(true);
  expect(mail.html).toContain("https://mesto.test/he/dashboard");
});

it("sends the frozen payload with a per-account idempotency key", async () => {
  const transport = vi.fn(async () => Response.json({ id: "email_1" }));
  const payload = renderProfileReminder(job, {
    from: "hello@mesto.test",
    siteUrl: "https://mesto.test",
  });
  await sendProfileReminder(
    { ...job, provider_payload: payload },
    { apiKey: "re_x_12345" },
    transport,
  );
  const [, init] = transport.mock.calls[0] as unknown as [string, RequestInit];
  expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe(
    `profile-reminder/${job.job_id}`,
  );
  await expect(
    sendProfileReminder(
      { ...job, provider_payload: payload },
      { apiKey: "re_x_12345" },
      async () => Response.json({ message: "nope" }, { status: 422 }),
    ),
  ).rejects.toThrow();
});

it("skips jobs that are no longer due and counts failures", async () => {
  const jobs = [job, { ...job, job_id: "2" }, { ...job, job_id: "3" }];
  const finished: [string, boolean][] = [];
  const result = await processProfileReminders({
    claim: async () => jobs.shift() ?? null,
    prepare: async (current) => (current.job_id === "2" ? null : { ok: 1 }),
    send: async (current) => {
      if (current.job_id === "3") throw new Error("provider down");
    },
    finish: async (current, delivered) => {
      finished.push([current.job_id, delivered]);
    },
  });
  expect(result).toEqual({ sent: 1, failed: 1, skipped: 1 });
  expect(finished).toEqual([
    [job.job_id, true],
    ["2", false],
    ["3", false],
  ]);
});
