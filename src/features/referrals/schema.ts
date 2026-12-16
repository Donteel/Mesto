import { z } from "zod";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .or(z.literal("").transform(() => undefined));

export const periodSchema = z.object({ from: date, to: date });

export const saveLinkSchema = z.object({
  linkId: z
    .uuid()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  name: z.string().trim().min(1).max(100),
  note: z.string().trim().max(500).default(""),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]{3,24}$/)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  active: z.enum(["yes"]).optional(),
});

export const assignSchema = z.object({
  linkId: z.uuid(),
  email: z.email().max(320),
});

export const unlinkSchema = z.object({
  linkId: z.uuid(),
  userId: z.uuid(),
});

export type LinkFormState = {
  status: "idle" | "saved" | "error";
  error?: "invalid" | "codeTaken" | "missing" | "unavailable";
};
export type AssignState = {
  status: "idle" | "assigned" | "error";
  error?: "invalid" | "accountMissing" | "missing" | "unavailable";
};

/** Midnight in Israel for a calendar date, as an ISO instant. */
export function israelMidnight(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d));
  const offset = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jerusalem",
    timeZoneName: "longOffset",
  })
    .formatToParts(guess)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = offset?.match(/GMT([+-])(\d{2}):(\d{2})/);
  const minutes = match
    ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]))
    : 0;
  return new Date(guess.getTime() - minutes * 60000).toISOString();
}

/** Period bounds for the database: [from 00:00, day after "to" 00:00). */
export function periodBounds(period: z.infer<typeof periodSchema>) {
  const next = (day: string) => {
    const value = new Date(`${day}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + 1);
    return value.toISOString().slice(0, 10);
  };
  return {
    period_start: period.from ? israelMidnight(period.from) : undefined,
    period_end: period.to ? israelMidnight(next(period.to)) : undefined,
  };
}

/** Today in Israel minus some days, as YYYY-MM-DD. */
export function israelDaysAgo(days: number, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
  }).format(now);
  const value = new Date(`${today}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
}
