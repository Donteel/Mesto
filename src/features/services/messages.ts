import type { Locale } from "@/i18n/config";

export const serviceMessages = {
  ru: {
    allServices: "Все услуги",
    allServicesHint: "Все разделы",
    directoryLabel: "Разделы услуг",
    sectionAll: "Все услуги раздела",
    indexTitle: "Все услуги",
    indexLead:
      "Мастера и специалисты в Израиле по разделам. Выберите услугу, чтобы увидеть мастеров, их работы и цены.",
    indexMetaTitle: "Все услуги — мастера и специалисты в Израиле | Mesto",
    groupTitle: "{group} в Израиле",
    groupLead:
      "Мастера с работами, ценами и районом выезда. Пишите напрямую, без посредников.",
    groupMetaTitle: "{group} в Израиле — мастера и цены | Mesto",
    groupMetaDescription:
      "{group}: мастера в Израиле, их работы, цены и контакты. Пишите напрямую, без посредников и комиссий.",
    servicesLabel: "Услуги раздела",
    priceFrom: "от {price}",
    moreServices: "Ещё услуги в разделе",
    specialists: "Специалисты раздела",
    specialistCount: {
      one: "{n} специалист",
      few: "{n} специалиста",
      many: "{n} специалистов",
      other: "{n} специалиста",
    },
    empty: "В этом разделе пока нет специалистов",
    emptyHint:
      "Мы только начинаем. Загляните в соседние разделы или поищите по названию услуги.",
    pricesNote: "Цены «от» взяты из профилей мастеров этого раздела.",
    otherSections: "Другие разделы",
    byPlace: "Мастера по городам",
    unavailable: "Раздел временно недоступен. Попробуйте обновить страницу.",
    benefitsLabel: "Почему Mesto",
    benefits: [
      [
        "Напрямую, без посредников",
        "Пишете мастеру в WhatsApp или звоните. Mesto не берёт комиссию.",
      ],
      [
        "Настоящие работы",
        "В профиле фото работ, которые загрузил сам мастер.",
      ],
      [
        "Цены видно заранее",
        "Услуги и цены указаны в профиле ещё до первого сообщения.",
      ],
      ["Рядом с вами", "Видно, где работает мастер и открыт ли он сейчас."],
    ],
    bandTitle: "Вы специалист? Создайте страницу услуг бесплатно",
    bandText:
      "Работы, цены и контакты по одной ссылке. Клиенты пишут вам напрямую.",
    bandAction: "Создать страницу",
    breadcrumbs: "Навигация",
  },
  he: {
    allServices: "כל השירותים",
    allServicesHint: "כל התחומים",
    directoryLabel: "תחומי שירות",
    sectionAll: "כל השירותים בתחום",
    indexTitle: "כל השירותים",
    indexLead:
      "אנשי מקצוע בישראל לפי תחומים. בחרו שירות כדי לראות אנשי מקצוע, עבודות ומחירים.",
    indexMetaTitle: "כל השירותים — אנשי מקצוע בישראל | Mesto",
    groupTitle: "{group} בישראל",
    groupLead:
      "אנשי מקצוע עם עבודות, מחירים ואזורי שירות. פונים ישירות, בלי מתווכים.",
    groupMetaTitle: "{group} בישראל — אנשי מקצוע ומחירים | Mesto",
    groupMetaDescription:
      "{group}: אנשי מקצוע בישראל, עבודות, מחירים ופרטי קשר. פונים ישירות, בלי מתווכים ובלי עמלות.",
    servicesLabel: "שירותים בתחום",
    priceFrom: "החל מ־{price}",
    moreServices: "שירותים נוספים בתחום",
    specialists: "אנשי מקצוע בתחום",
    specialistCount: {
      one: "איש מקצוע אחד",
      two: "{n} אנשי מקצוע",
      many: "{n} אנשי מקצוע",
      other: "{n} אנשי מקצוע",
    },
    empty: "עדיין אין אנשי מקצוע בתחום הזה",
    emptyHint: "אנחנו רק מתחילים. עיינו בתחומים קרובים או חפשו לפי שם השירות.",
    pricesNote: "מחירי ה״החל מ״ לקוחים מהפרופילים של אנשי המקצוע בתחום.",
    otherSections: "תחומים נוספים",
    byPlace: "בעלי מקצוע לפי עיר",
    unavailable: "התחום אינו זמין כרגע. נסו לרענן את העמוד.",
    benefitsLabel: "למה Mesto",
    benefits: [
      [
        "ישירות, בלי מתווכים",
        "פונים לבעל המקצוע בוואטסאפ או בטלפון. Mesto לא גובה עמלה.",
      ],
      ["עבודות אמיתיות", "בפרופיל יש תמונות עבודות שבעל המקצוע העלה בעצמו."],
      [
        "המחירים גלויים מראש",
        "השירותים והמחירים מופיעים בפרופיל עוד לפני ההודעה הראשונה.",
      ],
      ["קרוב אליכם", "רואים איפה בעל המקצוע עובד והאם הוא פתוח עכשיו."],
    ],
    bandTitle: "בעלי מקצוע? צרו עמוד שירותים בחינם",
    bandText: "עבודות, מחירים ופרטי קשר בקישור אחד. לקוחות פונים אליכם ישירות.",
    bandAction: "יצירת עמוד",
    breadcrumbs: "ניווט",
  },
} as const satisfies Record<Locale, unknown>;

export function specialistCount(locale: Locale, n: number) {
  const forms = serviceMessages[locale].specialistCount as Record<
    string,
    string
  >;
  const rule = new Intl.PluralRules(locale === "he" ? "he" : "ru").select(n);
  return (forms[rule] ?? forms.other).replace("{n}", String(n));
}
