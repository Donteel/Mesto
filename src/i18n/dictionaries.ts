import ru from "./dictionaries/ru.json";
import he from "./dictionaries/he.json";
import type { Locale } from "./config";

export const dictionaries = { ru, he } satisfies Record<Locale, typeof ru>;
