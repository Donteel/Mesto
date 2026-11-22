import { expect, it } from "vitest";
import {
  chatDay,
  chatInitials,
  chatTime,
} from "../../src/features/messages/presentation";

it("groups messages by the calendar day in Israel across UTC midnight", () => {
  expect(chatDay("2026-11-22T21:59:00Z")).toBe("2026-11-22");
  expect(chatDay("2026-11-22T22:01:00Z")).toBe("2026-11-23");
  expect(chatDay("2026-07-22T21:01:00Z")).toBe("2026-07-23");
});

it("uses at most two name initials without splitting unicode characters", () => {
  expect(chatInitials("  Анна   Леви Иванова ")).toBe("АЛ");
  expect(chatInitials("דנה לוי")).toBe("דל");
  expect(chatInitials("Александр")).toBe("А");
  expect(chatInitials("  ")).toBe("?");
});

it("shows compact Israel-local time instead of repeating the full date", () => {
  expect(chatTime("2026-11-22T08:05:00Z", "ru")).toBe("10:05");
  expect(chatTime("2026-11-22T08:05:00Z", "he")).toBe("10:05");
});
