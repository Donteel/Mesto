import type { Locale } from "@/i18n/config";

// Copy for the "category + place" landing pages. Russian has no declined city
// names in the database, so it uses "Category — Place"; Hebrew uses the
// preposition prefix ב־, which needs no declension.

const lowerFirst = (text: string) =>
  text.charAt(0).toLocaleLowerCase("ru") + text.slice(1);

export const localMessages = {
  ru: {
    israel: "Израиль",
    heading: (category: string, place: string | null) =>
      place ? `${category} — ${place}` : `${category} в Израиле`,
    metaTitle: (category: string, place: string | null) =>
      place
        ? `${category} — ${place}: мастера, цены и контакты | Mesto`
        : `${category} в Израиле: мастера, цены и контакты | Mesto`,
    shortTitle: (category: string, place: string | null) =>
      place
        ? `${category} — ${place}: мастера и цены | Mesto`
        : `${category} в Израиле: мастера и цены | Mesto`,
    metaDescription: (category: string, place: string | null, count: string) =>
      `${place ? `${place}: ` : "Израиль: "}${lowerFirst(category)} — ${count} с фото работ, ценами и контактами на Mesto. Пишите напрямую или звоните, без посредников и комиссий.`,
    intro: (category: string, place: string | null, zone = false) =>
      place
        ? `Мастера категории «${lowerFirst(category)}», которые работают ${zone ? `в зоне «${place}»` : `в городе ${place}`}, и мастера, которые выезжают по всей зоне или стране. У каждого — фото работ, цены и контакты. Пишите напрямую, Mesto не берёт комиссию.`
        : `Мастера категории «${lowerFirst(category)}» по всему Израилю: фото работ, цены и контакты. Выберите город или зону ниже, чтобы увидеть мастеров рядом. Пишите напрямую, Mesto не берёт комиссию.`,
    specialists: "Мастера",
    otherPlaces: (category: string) => `${category} в других местах`,
    otherCategories: (place: string) => `Другие услуги — ${place}`,
    sameSection: (section: string) => `Ещё в разделе «${section}»`,
    allIsrael: (category: string) => `${category} во всём Израиле`,
    places: "Города и зоны",
    popular: "Мастера по городам",
    related: (category: string) => `Другие мастера: ${lowerFirst(category)}`,
    breadcrumbs: "Навигация",
    allServices: "Все услуги",
    unavailable: "Страница временно недоступна. Попробуйте обновить её.",
  },
  he: {
    israel: "ישראל",
    heading: (category: string, place: string | null) =>
      place ? `${category} ב${place}` : `${category} בישראל`,
    metaTitle: (category: string, place: string | null) =>
      `${category} ב${place ?? "ישראל"} — אנשי מקצוע, מחירים ופרטי קשר | Mesto`,
    shortTitle: (category: string, place: string | null) =>
      `${category} ב${place ?? "ישראל"} — מחירים ופרטי קשר | Mesto`,
    metaDescription: (category: string, place: string | null, count: string) =>
      `${category} ב${place ?? "ישראל"}: ${count} עם תמונות של עבודות, מחירים ופרטי קשר ב־Mesto. פונים ישירות בוואטסאפ או בטלפון, בלי מתווכים ובלי עמלות.`,
    intro: (category: string, place: string | null) =>
      place
        ? `${category}: אנשי מקצוע שעובדים ב${place}, וגם כאלה שנותנים שירות בכל האזור או בכל הארץ. לכל אחד יש תמונות של עבודות, מחירים ופרטי קשר. פונים ישירות, ו־Mesto לא גובה עמלה.`
        : `${category}: אנשי מקצוע בכל הארץ: תמונות של עבודות, מחירים ופרטי קשר. בחרו עיר או אזור כדי לראות אנשי מקצוע קרובים. פונים ישירות, ו־Mesto לא גובה עמלה.`,
    specialists: "אנשי מקצוע",
    otherPlaces: (category: string) => `${category} במקומות נוספים`,
    otherCategories: (place: string) => `שירותים נוספים ב${place}`,
    sameSection: (section: string) => `עוד בתחום ${section}`,
    allIsrael: (category: string) => `${category} בכל הארץ`,
    places: "ערים ואזורים",
    popular: "בעלי מקצוע לפי עיר",
    related: (category: string) => `בעלי מקצוע נוספים: ${category}`,
    breadcrumbs: "ניווט",
    allServices: "כל השירותים",
    unavailable: "העמוד אינו זמין כרגע. נסו לרענן.",
  },
} satisfies Record<Locale, Record<string, unknown>>;
