import { workingHoursSchema } from "@/features/hours/schema";

// International (+972…) or Israeli local (0…) numbers with 9+ digits.
const PHONE = /(?:\+\s?\d|\b0)[\d\s().-]{6,}\d\b/g;
const PHONE_LABEL =
  /(?<!\p{L})(?:тел(?:ефон)?|phone|טל(?:פון)?)\.?\s*:?\s*(?=$|[\s,.;•])/giu;
const PICTOGRAPHS =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const BULLETS = /(?:^|\s)[•·*▪●◦‣](?=\s|$)/gu;

/** Card summary: no phone numbers, emoji or list markers, one line of prose. */
export function cardSummary(text: string, limit = 160) {
  const clean = text
    .replace(PICTOGRAPHS, " ")
    .replace(PHONE, (match) =>
      match.replace(/\D/g, "").length >= 9 ? " " : match,
    )
    .replace(PHONE_LABEL, " ")
    .replace(BULLETS, ",")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,.;:])(?:\s*[,.;:])+/g, "$1")
    .replace(/,(?=\S)/g, ", ")
    .replace(/^[\s,.;:]+|[\s,;:]+$/g, "")
    .trim();
  const chars = [...clean];
  if (chars.length <= limit) return clean;
  // Cut at the last word boundary and mark the cut, never mid-word.
  const cut = chars.slice(0, limit - 1).join("");
  const space = cut.lastIndexOf(" ");
  const head = space > cut.length * 0.6 ? cut.slice(0, space) : cut;
  return head.replace(/[\s,.;:!?\-–—]+$/u, "") + "…";
}

/** One or two letters for an avatar placeholder. */
export function initials(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  const letters = words
    .slice(0, 2)
    .map((word) => [...word][0] ?? "")
    .join("");
  return (letters || [...name.trim()][0] || "?").toLocaleUpperCase();
}

export type OpenStatus =
  | { state: "open"; until: string }
  | { state: "later"; from: string }
  | { state: "closed" };

/** Current state from the weekly schedule, in Israel time (index 0 = Sunday). */
export function openStatus(
  value: unknown,
  now: Date = new Date(),
  byAppointment = false,
): OpenStatus | null {
  // "By appointment": no "closed now" that would scare clients away.
  if (byAppointment) return null;
  const parsed = workingHoursSchema.safeParse(value);
  if (!parsed.success || parsed.data === null) return null;
  const { day, time } = israelClock(now);
  const today = parsed.data[day];
  if (!today) return { state: "closed" };
  if (time < today.open) return { state: "later", from: today.open };
  if (time < today.close) return { state: "open", until: today.close };
  return { state: "closed" };
}

/** Israel-time weekday (0 = Sunday) and "HH:MM". */
export function israelClock(now: Date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jerusalem",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    parts.weekday,
  );
  const time = `${parts.hour}:${parts.minute}`;
  return { day, time };
}

/** First served place plus how many more there are, e.g. "Афула +2". */
export function areaLabel(
  profile: {
    service_country: boolean;
    city_code: string | null;
    service_city_codes: string[];
    service_region_codes: string[];
  },
  cityName: (code: string) => string | undefined,
  regionName: (code: string) => string | undefined,
  countryLabel: string,
) {
  if (profile.service_country) return countryLabel;
  const names = [
    ...new Set([
      ...[profile.city_code, ...profile.service_city_codes]
        .filter((code): code is string => Boolean(code))
        .map(cityName),
      ...profile.service_region_codes.map(regionName),
    ]),
  ].filter((name): name is string => Boolean(name));
  if (!names.length) return null;
  return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
}
