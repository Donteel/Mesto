import { isLocale, type Locale } from "./config";

export const localeCookie = "mesto-locale";

export function preferredLocale(
  saved: string | undefined,
  acceptLanguage: string | null,
): Locale {
  if (saved && isLocale(saved)) return saved;
  const choices = (acceptLanguage ?? "")
    .split(",")
    .map((part, order) => {
      const [tag, ...parameters] = part.trim().toLowerCase().split(";");
      const quality = parameters.find((parameter) =>
        parameter.trim().startsWith("q="),
      );
      const weight = quality ? Number(quality.trim().slice(2)) : 1;
      const base = tag.split("-")[0];
      return { language: base === "iw" ? "he" : base, weight, order };
    })
    .filter(
      (choice) =>
        Number.isFinite(choice.weight) &&
        choice.weight > 0 &&
        choice.weight <= 1,
    )
    .sort((a, b) => b.weight - a.weight || a.order - b.order);
  for (const { language } of choices) if (isLocale(language)) return language;
  // Without a saved or browser language (messenger and social crawlers
  // building a link preview, among others) the site answers in Hebrew.
  return "he";
}
