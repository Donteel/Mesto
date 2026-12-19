import type { Locale } from "@/i18n/config";

const ru = {
  feedTitle: "Свежее от мастеров",
  feedLead: (city: string) =>
    city
      ? `Новые работы, акции и новости мастеров, которые работают в городе ${city}`
      : "Новые работы, акции и новости мастеров по всей стране",
  menu: "Лента",
  all: "Все",
  kinds: {
    work: "Новая работа",
    offer: "Акция",
    news: "Новость",
    joined: "Новый мастер",
  },
  otherCities: "Из других городов",
  empty: "Здесь пока нет постов. Мастера скоро начнут делиться работами.",
  emptyLocal: "В этом городе пока нет постов.",
  more: "Показать ещё",
  foldMore: (count: number, name: string) =>
    `Ещё ${count} ${count === 1 ? "пост" : count < 5 ? "поста" : "постов"} от \u2068${name}\u2069`,
  until: (date: string) => `До ${date}`,
  ended: "Акция завершилась",
  priceFrom: (price: string) => `от ${price}`,
  edited: "изменено",
  langLabel: { ru: "по-русски", he: "иврит" },
  like: "Нравится",
  unlike: "Убрать отметку",
  likes: (n: number) =>
    `${n} ${n % 10 === 1 && n % 100 !== 11 ? "отметка" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "отметки" : "отметок"} «нравится»`,
  likeSignIn: "Войдите, чтобы отметить пост",
  photo: (n: number, total: number) => `Фото ${n} из ${total}`,
  readMore: "Читать дальше",
  actions: "Действия с постом",
  report: "Пожаловаться",
  edit: "Изменить",
  remove: "Удалить",
  removeConfirm: "Удалить пост? Его нельзя будет вернуть.",
  reportTitle: "Жалоба на пост",
  reportReasons: {
    spam: "Спам или реклама не по теме",
    abuse: "Оскорбления",
    stolen: "Чужие фото",
    fraud: "Обман",
    other: "Другое",
  },
  reportNote: "Комментарий (необязательно)",
  reportSend: "Отправить жалобу",
  reportDone: "Спасибо, мы проверим этот пост.",
  cancel: "Отмена",
  close: "Закрыть",
  news: "Новости",
  allNews: "Все новости",
  newsOf: (name: string) => `Новости: ${name}`,
  backToProfile: "К странице мастера",
  // Composer
  write: "Написать в ленту",
  composerTitle: "Пост в ленту",
  editTitle: "Изменить пост",
  kindTabs: { work: "Работа", offer: "Акция", news: "Новость" },
  placeholder: {
    work: "Расскажите, что сделали: какая работа, сколько заняло, что важно клиенту.",
    offer: "Что предлагаете, на каких условиях и для кого.",
    news: "Отпуск, новый адрес, новая услуга, график на праздники…",
  },
  photos: "Фото",
  addPhoto: "Добавить фото",
  removePhoto: "Убрать фото",
  photoHint: (max: number) => `До ${max} фото. JPG, PNG, WebP или HEIC.`,
  photosFixed: "Фото в опубликованном посте не меняются.",
  uploading: "Загружаем фото…",
  untilLabel: "Акция действует до",
  priceLabel: "Цена от, ₪ (необязательно)",
  langLabelField: "Язык поста",
  langNames: { ru: "Русский", he: "Иврит" },
  publish: "Опубликовать",
  save: "Сохранить",
  publishing: "Публикуем…",
  rules: "Без ссылок. Только свои фото. До 3 постов в день и 10 в неделю.",
  published: "Пост опубликован",
  saved: "Изменения сохранены",
  removed: "Пост удалён",
  errors: {
    invalid: "Проверьте текст, фото и дату.",
    links: "Ссылки в постах не допускаются.",
    busy: "Сегодня уже опубликовано 3 поста (или 10 за неделю). Попробуйте позже.",
    duplicate: "Такой пост уже есть.",
    visible: "Писать в ленту можно, когда страница видна клиентам.",
    photo: "Не удалось загрузить фото. Попробуйте другое.",
    tooLarge: "Фото слишком большое.",
    quota: "Места для фото ленты больше нет. Удалите старые посты.",
    unavailable: "Не получилось. Попробуйте ещё раз.",
    signIn: "Войдите в аккаунт.",
  },
  // Owner list
  myPosts: "Мои посты в ленте",
  myPostsEmpty:
    "Покажите клиентам новые работы, акции и новости. Посты видны на вашей странице и в ленте.",
  hidden: "Скрыт администрацией",
  stats: (shown: number, opened: number, likes: number) =>
    `Показы: ${shown} · Открыли: ${opened} · «Нравится»: ${likes}`,
  open: "Открыть",
  feedOff: "Лента пока видна только администраторам",
};

const he: typeof ru = {
  feedTitle: "חדש מבעלי המקצוע",
  feedLead: (city: string) =>
    city
      ? `עבודות חדשות, מבצעים ועדכונים מבעלי מקצוע שעובדים ב${city}`
      : "עבודות חדשות, מבצעים ועדכונים מבעלי מקצוע בכל הארץ",
  menu: "פיד",
  all: "הכל",
  kinds: {
    work: "עבודה חדשה",
    offer: "מבצע",
    news: "עדכון",
    joined: "בעל מקצוע חדש",
  },
  otherCities: "מערים אחרות",
  empty: "עדיין אין כאן פוסטים. בעלי המקצוע יתחילו לשתף עבודות בקרוב.",
  emptyLocal: "עדיין אין פוסטים בעיר הזו.",
  more: "להציג עוד",
  foldMore: (count: number, name: string) =>
    count === 1
      ? `עוד פוסט אחד מ־\u2068${name}\u2069`
      : `עוד ${count} פוסטים מ־\u2068${name}\u2069`,
  until: (date: string) => `עד ${date}`,
  ended: "המבצע הסתיים",
  priceFrom: (price: string) => `החל מ־${price}`,
  edited: "נערך",
  langLabel: { ru: "ברוסית", he: "עברית" },
  like: "אהבתי",
  unlike: "להסיר סימון",
  likes: (n: number) => (n === 1 ? "סימון אהבתי אחד" : `${n} סימוני אהבתי`),
  likeSignIn: "התחברו כדי לסמן את הפוסט",
  photo: (n: number, total: number) => `תמונה ${n} מתוך ${total}`,
  readMore: "להמשך קריאה",
  actions: "פעולות לפוסט",
  report: "דיווח",
  edit: "עריכה",
  remove: "מחיקה",
  removeConfirm: "למחוק את הפוסט? לא ניתן יהיה לשחזר אותו.",
  reportTitle: "דיווח על פוסט",
  reportReasons: {
    spam: "ספאם או פרסום לא רלוונטי",
    abuse: "עלבונות",
    stolen: "תמונות של מישהו אחר",
    fraud: "הונאה",
    other: "אחר",
  },
  reportNote: "הערה (לא חובה)",
  reportSend: "לשלוח דיווח",
  reportDone: "תודה, נבדוק את הפוסט.",
  cancel: "ביטול",
  close: "סגירה",
  news: "עדכונים",
  allNews: "כל העדכונים",
  newsOf: (name: string) => `עדכונים: ${name}`,
  backToProfile: "לדף בעל המקצוע",
  write: "פוסט חדש",
  composerTitle: "פוסט לפיד",
  editTitle: "עריכת פוסט",
  kindTabs: { work: "עבודה", offer: "מבצע", news: "עדכון" },
  placeholder: {
    work: "ספרו מה עשיתם: איזו עבודה, כמה זמן לקח, מה חשוב ללקוח.",
    offer: "מה אתם מציעים, באילו תנאים ולמי.",
    news: "חופשה, כתובת חדשה, שירות חדש, שעות בחגים…",
  },
  photos: "תמונות",
  addPhoto: "הוספת תמונה",
  removePhoto: "הסרת תמונה",
  photoHint: (max: number) => `עד ${max} תמונות. JPG,‏ PNG,‏ WebP או HEIC.`,
  photosFixed: "לא ניתן לשנות תמונות בפוסט שפורסם.",
  uploading: "מעלים תמונות…",
  untilLabel: "המבצע בתוקף עד",
  priceLabel: "מחיר החל מ־, ₪ (לא חובה)",
  langLabelField: "שפת הפוסט",
  langNames: { ru: "רוסית", he: "עברית" },
  publish: "לפרסם",
  save: "לשמור",
  publishing: "מפרסמים…",
  rules: "בלי קישורים. רק תמונות שלכם. עד 3 פוסטים ביום ו־10 בשבוע.",
  published: "הפוסט פורסם",
  saved: "השינויים נשמרו",
  removed: "הפוסט נמחק",
  errors: {
    invalid: "בדקו את הטקסט, התמונות והתאריך.",
    links: "אסור לשים קישורים בפוסטים.",
    busy: "כבר פורסמו היום 3 פוסטים (או 10 השבוע). נסו מאוחר יותר.",
    duplicate: "פוסט כזה כבר קיים.",
    visible: "אפשר לכתוב בפיד כשהדף גלוי ללקוחות.",
    photo: "לא הצלחנו להעלות את התמונה. נסו תמונה אחרת.",
    tooLarge: "התמונה גדולה מדי.",
    quota: "נגמר המקום לתמונות בפיד. מחקו פוסטים ישנים.",
    unavailable: "משהו השתבש. נסו שוב.",
    signIn: "התחברו לחשבון.",
  },
  myPosts: "הפוסטים שלי בפיד",
  myPostsEmpty:
    "הראו ללקוחות עבודות חדשות, מבצעים ועדכונים. הפוסטים מופיעים בדף שלכם ובפיד.",
  hidden: "הוסתר על ידי המנהלים",
  stats: (shown: number, opened: number, likes: number) =>
    `הצגות: ${shown} · נפתח: ${opened} · אהבתי: ${likes}`,
  open: "לפתוח",
  feedOff: "הפיד גלוי כרגע רק למנהלים",
};

export const feedMessages: Record<Locale, typeof ru> = { ru, he };
export type FeedMessages = typeof ru;

export function formatPostDate(iso: string, locale: Locale, now = new Date()) {
  const date = new Date(iso);
  const minutes = Math.round((now.getTime() - date.getTime()) / 60000);
  const rtf = new Intl.RelativeTimeFormat(locale === "he" ? "he" : "ru", {
    numeric: "auto",
  });
  if (minutes < 1) return rtf.format(0, "minute");
  if (minutes < 60) return rtf.format(-minutes, "minute");
  if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), "hour");
  if (minutes < 60 * 24 * 7)
    return rtf.format(-Math.round(minutes / 1440), "day");
  return new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  }).format(date);
}
export function formatDay(day: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
  }).format(new Date(`${day}T00:00:00Z`));
}
export function formatShekels(agorot: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: agorot % 100 ? 2 : 0,
  }).format(agorot / 100);
}

const adminRu = {
  title: "Лента мастеров",
  hintOn:
    "Лента открыта для всех. Посты выходят сразу; здесь их можно скрыть с причиной (мастер получит её в чате «Команда Mesto»).",
  hintOff:
    "Лента выключена (FEED_ENABLED) и видна только администраторам. Посты выходят сразу; здесь их можно скрыть с причиной.",
  openFeed: "Открыть ленту",
  filters: {
    all: "Все",
    reported: "С жалобами",
    hidden: "Скрытые",
    deleted: "Удалённые",
  },
  kinds: {
    work: "Работа",
    offer: "Акция",
    news: "Новость",
    joined: "Новый мастер",
  },
  status: { published: "Опубликован", hidden: "Скрыт", deleted: "Удалён" },
  reasons: {
    spam: "спам",
    abuse: "оскорбления",
    stolen: "чужие фото",
    fraud: "обман",
    other: "другое",
  },
  reports: (n: number) => `жалоб: ${n}`,
  hiddenBecause: "Причина скрытия",
  reasonPlaceholder: "Причина для мастера",
  hide: "Скрыть",
  restore: "Вернуть",
  dismiss: "Жалобы не подтвердились",
  remove: "Удалить",
  open: "Открыть",
  none: "Постов нет.",
  prev: "Назад",
  next: "Дальше",
};
const adminHe: typeof adminRu = {
  title: "פיד בעלי המקצוע",
  hintOn:
    "הפיד פתוח לכולם. פוסטים מתפרסמים מיד; כאן אפשר להסתיר אותם עם סיבה (בעל המקצוע יקבל אותה בצ׳אט «צוות Mesto»).",
  hintOff:
    "הפיד כבוי (FEED_ENABLED) וגלוי רק למנהלים. פוסטים מתפרסמים מיד; כאן אפשר להסתיר אותם עם סיבה.",
  openFeed: "לפיד",
  filters: {
    all: "הכל",
    reported: "עם דיווחים",
    hidden: "מוסתרים",
    deleted: "נמחקו",
  },
  kinds: {
    work: "עבודה",
    offer: "מבצע",
    news: "עדכון",
    joined: "בעל מקצוע חדש",
  },
  status: { published: "פורסם", hidden: "מוסתר", deleted: "נמחק" },
  reasons: {
    spam: "ספאם",
    abuse: "פוגעני",
    stolen: "תמונות של אחרים",
    fraud: "הונאה",
    other: "אחר",
  },
  reports: (n: number) => `דיווחים: ${n}`,
  hiddenBecause: "סיבת ההסתרה",
  reasonPlaceholder: "סיבה לבעל המקצוע",
  hide: "להסתיר",
  restore: "להחזיר",
  dismiss: "הדיווחים לא אושרו",
  remove: "למחוק",
  open: "לפתוח",
  none: "אין פוסטים.",
  prev: "הקודם",
  next: "הבא",
};
export const adminFeedMessages: Record<Locale, typeof adminRu> = {
  ru: adminRu,
  he: adminHe,
};
