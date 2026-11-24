export type CategoryOption = { code: string; label: string; search?: string };

const aliases: Record<string, string> = {
  tattoo: "тату мастер татуировщик tattoo artist אמן קעקועים",
  "tattoo-removal":
    "сведение тату удаление татуировок tattoo removal הסרת קעקועים",
  "manual-therapy":
    "мануальный терапевт мануальная терапия manual therapy טיפול מנואלי",
};

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[-–—]/g, " ");
}

export function matchesCategory(option: CategoryOption, query: string) {
  const text = normalize(
    `${option.label} ${option.search ?? ""} ${aliases[option.code] ?? ""}`,
  );
  return normalize(query)
    .trim()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
