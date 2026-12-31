import type { Locale } from "@/i18n/config";
import type { Section } from "./schema";

const ru = {
  title: "Вопросы и ответы",
  intro:
    "Частые вопросы об услугах в Израиле: цены, как выбрать мастера, что учесть. Отвечают команда Mesto, мастера и пользователи сайта.",
  metaDescription:
    "Ответы на частые вопросы об услугах в Израиле: сколько стоит, как выбрать мастера и на что обратить внимание. От команды Mesto и мастеров.",
  search: "Поиск по вопросам",
  searchPlaceholder: "Например: сколько стоит электрик",
  find: "Найти",
  all: "Все",
  sections: {
    beauty: "Красота",
    home: "Дом и ремонт",
    health: "Здоровье",
    kids: "Дети и учёба",
    events: "Праздники и еда",
    pets: "Животные",
    pros: "Для мастеров",
    other: "Другое",
  } satisfies Record<Section, string>,
  answers: (n: number) =>
    n % 10 === 1 && n % 100 !== 11
      ? `${n} ответ`
      : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
        ? `${n} ответа`
        : `${n} ответов`,
  noAnswers: "Пока без ответа",
  empty: "Ничего не нашлось",
  emptyHint: "Попробуйте другие слова или задайте свой вопрос.",
  previous: "Назад",
  next: "Дальше",
  page: "Страница",
  ask: "Задать вопрос",
  notFound: "Не нашли ответ?",
  notFoundHint:
    "Задайте свой вопрос, на него ответят мастера, пользователи и команда Mesto.",
  home: "Главная",
  askedBy: "Вопрос от посетителя",
  teamName: "Команда Mesto",
  teamRole: "Редакция сайта",
  teamBadge: "Ответ редакции",
  teamMark: "Вопрос редакции",
  masterBadge: "Мастер на Mesto",
  userName: "Пользователь Mesto",
  userBadge: "Пользователь",
  profile: "Профиль мастера",
  waiting: "На этот вопрос пока нет ответа. Ответьте первым.",
  related: "Похожие вопросы",
  ctaTitle: (category: string, city: string | null) =>
    city ? `${category}: ${city}` : category,
  ctaMasters: (n: number) =>
    n
      ? `Найдено мастеров: ${n}. Пишите напрямую, без посредников.`
      : "Посмотрите мастеров в каталоге и напишите напрямую.",
  ctaButton: "Смотреть мастеров",
  ctaFallback: "Найдите мастера рядом",
  yourAnswer: "Ваш ответ",
  answerRules: "Ответ появится сразу. Без рекламы, ссылок и телефонов.",
  teamAnswerHint:
    "Вы администратор: ответ сразу появится на сайте от имени «Команды Mesto» с логотипом и отметкой команды.",
  signIn: "Войти и ответить",
  answerLabel: "Текст ответа",
  send: "Опубликовать ответ",
  sending: "Отправляем…",
  answerSent: "Ответ опубликован.",
  ownPending: "Ваш ответ на проверке.",
  answerErrors: {
    invalid: "Проверьте текст ответа.",
    short: "Ответ слишком короткий: нужно хотя бы 20 символов.",
    links: "Уберите ссылки из ответа.",
    page: "Войдите в аккаунт, чтобы ответить.",
    duplicate: "Вы уже ответили на этот вопрос.",
    busy: "Слишком много ответов подряд. Попробуйте через час.",
    unavailable: "Не удалось отправить. Попробуйте ещё раз.",
  },
  askTitle: "Задать вопрос",
  askIntro:
    "Спросите о цене, выборе мастера или услуге. Ваше имя не показывается: вопрос будет подписан «Вопрос от посетителя». Вопрос сразу появится на сайте.",
  askTitleLabel: "Ваш вопрос",
  askTitleHint: "Коротко, как вы бы спросили в Google. От 10 до 200 символов.",
  askBodyLabel: "Подробности (необязательно)",
  askBodyHint: "Город, что именно нужно, сроки. Не указывайте телефон.",
  askSectionLabel: "Тема",
  askCategoryLabel: "Кому вопрос",
  askCategoryAny: "Всем мастерам",
  newForMaster: "Новые вопросы",
  askSend: "Отправить вопрос",
  askSent: "Вопрос опубликован. Ответы появятся на странице вопроса.",
  openQuestion: "Открыть мой вопрос",
  askAnother: "Задать ещё вопрос",
  backToList: "Ко всем вопросам",
  askErrors: {
    invalid: "Проверьте вопрос: от 10 до 200 символов.",
    links: "Уберите ссылки из вопроса.",
    busy: "Сейчас слишком много вопросов. Попробуйте позже.",
    unavailable: "Не удалось отправить. Попробуйте ещё раз.",
  },
  published: (date: string) => `Опубликовано ${date}`,
  rules: "Правила раздела",
  rulesUpdated: "Обновлено",
  rulesAgree: "Отправляя, вы соглашаетесь с",
  rulesAgreeLink: "правилами раздела",
};

const he: typeof ru = {
  title: "שאלות ותשובות",
  intro:
    "שאלות נפוצות על שירותים בישראל: מחירים, איך בוחרים בעל מקצוע ועל מה לשים לב. עונים צוות Mesto, בעלי מקצוע ומשתמשי האתר.",
  metaDescription:
    "תשובות לשאלות נפוצות על שירותים בישראל: כמה זה עולה, איך בוחרים בעל מקצוע ועל מה לשים לב. מצוות Mesto ומבעלי מקצוע.",
  search: "חיפוש בשאלות",
  searchPlaceholder: "לדוגמה: כמה עולה חשמלאי",
  find: "חיפוש",
  all: "הכול",
  sections: {
    beauty: "יופי",
    home: "בית ושיפוצים",
    health: "בריאות",
    kids: "ילדים ולימודים",
    events: "אירועים ואוכל",
    pets: "חיות מחמד",
    pros: "לבעלי מקצוע",
    other: "אחר",
  },
  answers: (n: number) => (n === 1 ? "תשובה אחת" : `${n} תשובות`),
  noAnswers: "עדיין אין תשובה",
  empty: "לא נמצאו שאלות",
  emptyHint: "נסו מילים אחרות או שאלו שאלה משלכם.",
  previous: "הקודם",
  next: "הבא",
  page: "עמוד",
  ask: "שאלו שאלה",
  notFound: "לא מצאתם תשובה?",
  notFoundHint: "שאלו שאלה משלכם — בעלי מקצוע, משתמשים וצוות Mesto יענו.",
  home: "ראשי",
  askedBy: "שאלה של גולש/ת",
  teamName: "צוות Mesto",
  teamRole: "מערכת האתר",
  teamBadge: "תשובת המערכת",
  teamMark: "שאלת המערכת",
  masterBadge: "בעל/ת מקצוע ב-Mesto",
  userName: "משתמש/ת Mesto",
  userBadge: "משתמש/ת",
  profile: "לפרופיל",
  waiting: "לשאלה הזאת עדיין אין תשובה. היו הראשונים לענות.",
  related: "שאלות דומות",
  ctaTitle: (category: string, city: string | null) =>
    city ? `${category}: ${city}` : category,
  ctaMasters: (n: number) =>
    n
      ? `נמצאו ${n} בעלי מקצוע. פונים ישירות, בלי מתווכים.`
      : "ראו בעלי מקצוע בקטלוג ופנו ישירות.",
  ctaButton: "לבעלי המקצוע",
  ctaFallback: "מצאו בעל מקצוע קרוב",
  yourAnswer: "התשובה שלך",
  answerRules: "התשובה תופיע מיד. בלי פרסום, קישורים וטלפונים.",
  teamAnswerHint:
    "אתם מנהלי האתר: התשובה תופיע מיד בשם ״צוות Mesto״ עם הלוגו וסימון הצוות.",
  signIn: "להתחבר ולענות",
  answerLabel: "טקסט התשובה",
  send: "לפרסם תשובה",
  sending: "שולחים…",
  answerSent: "התשובה פורסמה.",
  ownPending: "התשובה שלך בבדיקה.",
  answerErrors: {
    invalid: "בדקו את טקסט התשובה.",
    short: "התשובה קצרה מדי: לפחות 20 תווים.",
    links: "הסירו קישורים מהתשובה.",
    page: "התחברו לחשבון כדי לענות.",
    duplicate: "כבר עניתם על השאלה הזאת.",
    busy: "יותר מדי תשובות ברצף. נסו שוב בעוד שעה.",
    unavailable: "השליחה נכשלה. נסו שוב.",
  },
  askTitle: "שאלו שאלה",
  askIntro:
    "שאלו על מחיר, בחירת בעל מקצוע או שירות. השם שלכם לא מוצג: השאלה תופיע כ״שאלה של גולש/ת״. השאלה תופיע באתר מיד.",
  askTitleLabel: "השאלה שלך",
  askTitleHint: "בקצרה, כמו שהייתם שואלים בגוגל. 10 עד 200 תווים.",
  askBodyLabel: "פרטים (לא חובה)",
  askBodyHint: "עיר, מה בדיוק צריך, מתי. אל תכתבו מספר טלפון.",
  askSectionLabel: "נושא",
  askCategoryLabel: "למי השאלה",
  askCategoryAny: "לכל בעלי המקצוע",
  newForMaster: "שאלות חדשות",
  askSend: "לשלוח שאלה",
  askSent: "השאלה פורסמה. התשובות יופיעו בעמוד השאלה.",
  openQuestion: "לשאלה שלי",
  askAnother: "שאלו שאלה נוספת",
  backToList: "לכל השאלות",
  askErrors: {
    invalid: "בדקו את השאלה: 10 עד 200 תווים.",
    links: "הסירו קישורים מהשאלה.",
    busy: "יש כרגע יותר מדי שאלות. נסו מאוחר יותר.",
    unavailable: "השליחה נכשלה. נסו שוב.",
  },
  published: (date: string) => `פורסם ${date}`,
  rules: "כללי המדור",
  rulesUpdated: "עודכן",
  rulesAgree: "בשליחה אתם מסכימים ל",
  rulesAgreeLink: "כללי המדור",
};

export const questionMessages = { ru, he };

export const adminQuestionMessages = {
  title: "Вопросы и ответы",
  hint: "Вопросы посетителей и ответы мастеров появляются на сайте сразу, без проверки. Здесь можно скрыть, исправить или удалить лишнее. Ваши ответы и вопросы с сайта подписываются «Команда Mesto». Имя спросившего на сайте не показывается.",
  pendingQuestions: "Ждут решения (отправлены до отмены проверки)",
  pendingAnswers: "Ответы, ждущие решения (отправлены до отмены проверки)",
  recentAnswers: "Свежие ответы мастеров",
  published: "Опубликованные вопросы",
  rejected: "Скрытые",
  none: "Пусто",
  show: "Показать",
  hide: "Скрыть",
  newQuestion: "Новый вопрос",
  edit: "Открыть",
  open: "На сайте",
  status: {
    pending: "Ждёт решения",
    published: "Опубликован",
    rejected: "Скрыт",
  },
  fields: {
    title: "Вопрос",
    body: "Подробности",
    slug: "Адрес (латиница, через дефис)",
    locale: "Язык",
    topic: "Ключ темы (одинаковый у RU и HE версии)",
    section: "Раздел",
    category: "Категория мастеров (для блока «Смотреть мастеров»)",
    city: "Город",
    status: "Статус",
    none: "Не выбрано",
  },
  save: "Сохранить",
  saved: "Сохранено",
  remove: "Удалить",
  confirmRemove: "Удалить без возможности восстановления?",
  done: "Готово",
  failed: "Не получилось. Попробуйте ещё раз.",
  answers: "Ответы",
  team: "Команда Mesto",
  master: "Мастер",
  user: "Пользователь",
  addAnswer: "Ответ команды Mesto",
  answerText:
    "Текст ответа (пустая строка = новый абзац, строка с «- » = пункт списка)",
  publishAnswer: "Опубликовать ответ",
  errors: {
    invalid: "Проверьте поля: вопрос 10–200 символов, ответ от 20.",
    slug: "Такой адрес уже занят.",
    topic: "Этот ключ темы уже есть у вопроса на этом языке.",
    unavailable: "Не удалось сохранить. Попробуйте ещё раз.",
  },
  back: "Ко всем вопросам",
};

/** Search description of the questions list; every section has its own. */
export const questionListDescription = (
  locale: Locale,
  section: Section | "",
) => {
  const t = questionMessages[locale];
  return section
    ? `${t.sections[section]}. ${t.metaDescription}`
    : t.metaDescription;
};
