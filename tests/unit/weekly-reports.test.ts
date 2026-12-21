import { describe, expect, it } from "vitest";
import {
  processWeeklyReports,
  renderWeeklyReport,
  weeklyReportConfig,
} from "../../src/features/weekly-reports/email";
import {
  teamCardPreview,
  teamCardSchema,
  weekRange,
  weeklyDemand,
  weeklyNumbers,
  weeklyTip,
  type WeeklyStats,
} from "../../src/features/messages/team";
import { renderAlert } from "../../src/features/owner-alerts/telegram";

const stats: WeeklyStats = {
  week_start: "2026-12-13",
  views: 12,
  prev_views: 9,
  catalog: 46,
  prev_catalog: 50,
  whatsapp: 2,
  phone: 1,
  demand: 34,
  category_ru: "Ремонт кондиционеров",
  category_he: "תיקון מזגנים",
  slug: "david-cohen",
  name: "Давид <b>",
  facts: {
    works: 3,
    products: 0,
    avatar: true,
    hours: true,
    description: 300,
    whatsapp: true,
  },
};
const job = {
  job_id: "4b0f9a0e-0000-4000-8000-000000000001",
  claim_token: "4b0f9a0e-0000-4000-8000-000000000002",
  recipient_email: "master@mesto.test",
  locale: "ru",
  stats,
};
const config = { from: "team@mesto.test", siteUrl: "https://mesto.test" };

describe("weekly report", () => {
  it("stays off unless enabled and rejects broken settings", () => {
    expect(weeklyReportConfig({})).toBeNull();
    expect(() =>
      weeklyReportConfig({ WEEKLY_REPORTS_ENABLED: "true" }),
    ).toThrow();
    expect(
      weeklyReportConfig({
        WEEKLY_REPORTS_ENABLED: "true",
        RESEND_API_KEY: "re_12345678",
        CHAT_EMAIL_FROM: "team@mesto.test",
        NEXT_PUBLIC_SITE_URL: "https://mesto.test",
        WEEKLY_REPORTS_SEND_HOUR: "",
      })?.sendHour,
    ).toBe(9);
  });
  it("shows only real numbers and only growth", () => {
    const numbers = weeklyNumbers(stats, "ru");
    expect(numbers.map((n) => n.value)).toEqual([46, 12, 2, 1]);
    expect(numbers[0].delta).toBeNull();
    expect(numbers[1].delta).toBe("+3");
    expect(
      weeklyNumbers({ ...stats, whatsapp: 0, phone: 0 }, "ru").map(
        (n) => n.key,
      ),
    ).toEqual(["catalog", "views"]);
    expect(weeklyDemand(stats, "ru")).toContain("34 раза");
    expect(weeklyDemand({ ...stats, demand: 2 }, "ru")).toBeNull();
    expect(weeklyTip(stats, "ru")).toContain("3 фото");
    expect(weekRange("2026-12-13", "ru")).toBe("13–19 декабря");
    expect(weekRange("2026-12-27", "ru")).toBe("27 декабря – 2 января");
    expect(weekRange("2026-12-13", "he")).toBe("\u206613–19\u2069 בדצמבר");
  });
  it("renders RU and HE letters in the site template", () => {
    const ru = renderWeeklyReport(job, config);
    expect(ru.subject).toBe("Ваша неделя на Mesto: 12 просмотров страницы");
    expect(ru.html).toContain("Показы в каталоге и поиске");
    expect(ru.html).toContain("https://mesto.test/ru/messages");
    expect(ru.text).toContain("Нажали WhatsApp: 2");
    const he = renderWeeklyReport({ ...job, locale: "he" }, config);
    expect(he.html).toContain('dir="rtl"');
    expect(he.subject).toContain("12");
    expect(() =>
      renderWeeklyReport({ ...job, recipient_email: "nope" }, config),
    ).toThrow();
    expect(() =>
      renderWeeklyReport({ ...job, stats: { views: "x" } }, config),
    ).toThrow();
  });
  it("queues, then sends and acknowledges each claimed letter", async () => {
    const done: boolean[] = [];
    const jobs = [job];
    const result = await processWeeklyReports({
      queue: async () => 1,
      claim: async () => jobs.shift() ?? null,
      prepare: async () => ({ frozen: true }),
      send: async () => {},
      finish: async (_job, delivered) => {
        done.push(delivered);
      },
    });
    expect(result).toEqual({ queued: 1, sent: 1, failed: 0, skipped: 0 });
    expect(done).toEqual([true]);
  });
  it("accepts only known team cards", () => {
    expect(teamCardSchema.safeParse({ kind: "weekly", ...stats }).success).toBe(
      true,
    );
    expect(
      teamCardSchema.safeParse({ kind: "welcome", name: "A", slug: "a-b" })
        .success,
    ).toBe(true);
    expect(teamCardSchema.safeParse({ kind: "other" }).success).toBe(false);
  });
  it("alerts the owner about a master writing to the team", () => {
    const text = renderAlert(
      {
        id: 1,
        kind: "team_message",
        payload: {
          thread: "4b0f9a0e-0000-4000-8000-000000000003",
          name: "Давид",
          body: "<b>Помогите</b>",
        },
        created_at: "2026-12-18T10:00:00Z",
      },
      "https://mesto.test",
    );
    expect(text).toContain("Команде Mesto");
    expect(text).toContain("&lt;b&gt;Помогите&lt;/b&gt;");
    expect(text).toContain(
      "https://mesto.test/ru/admin/team/4b0f9a0e-0000-4000-8000-000000000003",
    );
  });
});

describe("team card preview in the chat list", () => {
  it("follows the reader's language, not the stored text", () => {
    const welcome = teamCardSchema.parse({
      kind: "welcome",
      name: "Anna",
      slug: "anna",
    });
    expect(teamCardPreview(welcome, "he")).toContain("צוות Mesto");
    expect(teamCardPreview(welcome, "he")).toContain("Anna");
    expect(teamCardPreview(welcome, "ru")).toContain("Команда Mesto");
    const weekly = teamCardSchema.parse({ ...stats, kind: "weekly" });
    expect(teamCardPreview(weekly, "he")).toBe("השבוע שלך ב-Mesto");
    expect(teamCardPreview(weekly, "ru")).toBe("Ваша неделя на Mesto");
  });
});
